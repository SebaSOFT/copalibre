#!/bin/sh
# Normalizes build-time http://localhost:4321 origin references inside static
# Starlight help HTML metadata (canonical, alternate, og:url) and llms*.txt
# indexes to the running installation's COPALIBRE_APP_URL origin once per
# origin change before launching Caddy.
set -eu

WEB_ROOT="${COPALIBRE_WEB_ROOT:-/srv}"
STATE_FILE="${COPALIBRE_WEB_ORIGIN_STATE_FILE:-/tmp/.copalibre-web-origin}"
DEFAULT_ORIGIN="http://localhost:4321"
NL_X=$(printf '\nx')

exec_next() {
  if [ "$#" -gt 0 ]; then
    exec "$@"
  fi
  exit 0
}

normalize_origin() {
  RAW_ORIGIN_INPUT="$1" awk '
    BEGIN {
      raw = ENVIRON["RAW_ORIGIN_INPUT"]
      sub(/^[ \t\r\n]+/, "", raw)
      sub(/[ \t\r\n]+$/, "", raw)
      if (raw == "" || raw ~ /[ \t\r\n]/) exit 1

      sep = index(raw, "://")
      if (sep <= 1) exit 1
      scheme = tolower(substr(raw, 1, sep - 1))
      if (scheme != "http" && scheme != "https") exit 1

      rest = substr(raw, sep + 3)
      cut = length(rest) + 1
      for (i = 1; i <= 3; i++) {
        ch = substr("/?#", i, 1)
        pos = index(rest, ch)
        if (pos > 0 && pos < cut) cut = pos
      }
      authority = substr(rest, 1, cut - 1)
      if (authority == "" || index(authority, "@") > 0) exit 1
      if (authority !~ /^[A-Za-z0-9._:\[\]-]+$/) exit 1

      port = ""
      if (substr(authority, 1, 1) == "[") {
        rb = index(authority, "]")
        if (rb <= 2) exit 1
        ipv6 = substr(authority, 2, rb - 2)
        if (ipv6 !~ /^[0-9A-Fa-f:.]+$/ || index(ipv6, ":") == 0) exit 1
        host = "[" tolower(ipv6) "]"
        after = substr(authority, rb + 1)
        if (after != "") {
          if (substr(after, 1, 1) != ":") exit 1
          port = substr(after, 2)
          if (port == "" || port !~ /^[0-9]+$/) exit 1
        }
      } else {
        if (authority ~ /[\[\]]/) exit 1
        colon = index(authority, ":")
        if (colon > 0) {
          host = substr(authority, 1, colon - 1)
          port = substr(authority, colon + 1)
          if (port == "" || port !~ /^[0-9]+$/) exit 1
        } else {
          host = authority
        }
        if (host == "" || host ~ /^[.-]/ || host ~ /-$/) exit 1
        if (index(host, "..") > 0) exit 1
        host = tolower(host)
      }

      if (port != "") {
        pnum = port + 0
        if (pnum < 1 || pnum > 65535) exit 1
        if ((scheme == "http" && pnum == 80) || (scheme == "https" && pnum == 443)) {
          port = ""
        } else {
          port = pnum ""
        }
      }

      if (port != "") {
        printf "%s://%s:%s\n", scheme, host, port
      } else {
        printf "%s://%s\n", scheme, host
      }
    }
  '
}

HTML_AWK_PROGRAM='
function find_tag_end(str,    i, n, ch, q) {
  n = length(str)
  q = ""
  for (i = 2; i <= n; i++) {
    ch = substr(str, i, 1)
    if (q != "") {
      if (ch == q) q = ""
    } else if (ch == "\"" || ch == "\047") {
      q = ch
    } else if (ch == ">") {
      return i
    }
  }
  return 0
}

function find_close_tag(str, close_pat,    low, offset, pos, next_ch) {
  low = tolower(str)
  offset = 0
  while (1) {
    pos = index(low, close_pat)
    if (pos == 0) return 0
    next_ch = substr(low, pos + length(close_pat), 1)
    if (next_ch ~ /[ \t\r\n>]/) {
      return offset + pos
    }
    offset += pos + length(close_pat) - 1
    low = substr(low, pos + length(close_pat))
  }
}

function rewrite_tag(tag, tname, prev, next_origin,    gt, pos, ch, nstart, aname, q, vstart, vlen, rel_val, prop_val, target_start, target_len, tval, plen, boundary, new_tval) {
  if (index(tag, prev) == 0) return tag
  gt = length(tag)
  pos = 2 + length(tname)
  rel_val = ""
  prop_val = ""
  target_start = 0
  target_len = 0

  while (pos < gt) {
    ch = substr(tag, pos, 1)
    if (ch ~ /[ \t\r\n\/]/) {
      pos++
      continue
    }
    nstart = pos
    while (pos < gt) {
      ch = substr(tag, pos, 1)
      if (ch ~ /[ \t\r\n=\/>]/) break
      pos++
    }
    if (pos == nstart) {
      pos++
      continue
    }
    aname = tolower(substr(tag, nstart, pos - nstart))
    while (pos < gt && substr(tag, pos, 1) ~ /[ \t\r\n]/) pos++
    if (substr(tag, pos, 1) != "=") continue
    pos++
    while (pos < gt && substr(tag, pos, 1) ~ /[ \t\r\n]/) pos++
    if (pos >= gt) break

    q = substr(tag, pos, 1)
    if (q == "\"" || q == "\047") {
      pos++
      vstart = pos
      while (pos < gt && substr(tag, pos, 1) != q) pos++
      vlen = pos - vstart
      if (pos < gt && substr(tag, pos, 1) == q) pos++
    } else {
      vstart = pos
      while (pos < gt && substr(tag, pos, 1) !~ /[ \t\r\n>]/) {
        if (substr(tag, pos, 2) == "/>") break
        pos++
      }
      vlen = pos - vstart
    }

    if (tname == "link") {
      if (aname == "rel") rel_val = tolower(substr(tag, vstart, vlen))
      else if (aname == "href") {
        target_start = vstart
        target_len = vlen
      }
    } else if (tname == "meta") {
      if (aname == "property") prop_val = tolower(substr(tag, vstart, vlen))
      else if (aname == "content") {
        target_start = vstart
        target_len = vlen
      }
    }
  }

  if (target_start == 0) return tag
  if (tname == "link" && rel_val != "canonical" && rel_val != "alternate") return tag
  if (tname == "meta" && prop_val != "og:url") return tag

  tval = substr(tag, target_start, target_len)
  plen = length(prev)
  if (substr(tval, 1, plen) == prev) {
    boundary = substr(tval, plen + 1, 1)
    if (boundary == "" || boundary == "/" || boundary == "?" || boundary == "#") {
      new_tval = next_origin substr(tval, plen + 1)
      if (new_tval != tval) {
        changed = 1
        return substr(tag, 1, target_start - 1) new_tval substr(tag, target_start + target_len)
      }
    }
  }
  return tag
}

BEGIN {
  prev = ENVIRON["PREV_ORIGIN"]
  next_origin = ENVIRON["NEXT_ORIGIN"]
  has_eof_nl = ENVIRON["HAS_EOF_NL"]
  state = "DATA"
  close_pat = ""
  tag_buf = ""
  emitted_any = 0
  changed = 0
}

{
  if (state == "TAG_BUF") {
    s = tag_buf "\n" $0
    tag_buf = ""
    state = "DATA"
  } else {
    if (emitted_any) printf "\n"
    emitted_any = 1
    s = $0
  }

  while (length(s) > 0) {
    if (state == "COMMENT") {
      endc = index(s, "-->")
      if (endc == 0) {
        printf "%s", s
        s = ""
      } else {
        printf "%s", substr(s, 1, endc + 2)
        s = substr(s, endc + 3)
        state = "DATA"
      }
      continue
    }

    if (state == "RAW") {
      cpos = find_close_tag(s, close_pat)
      if (cpos == 0) {
        printf "%s", s
        s = ""
      } else {
        end_gt = index(substr(s, cpos), ">")
        if (end_gt == 0) {
          printf "%s", s
          s = ""
        } else {
          printf "%s", substr(s, 1, cpos + end_gt - 1)
          s = substr(s, cpos + end_gt)
          state = "DATA"
          close_pat = ""
        }
      }
      continue
    }

    if (index(s, prev) == 0 && length(s) >= 7 && tolower(substr(s, length(s) - 6)) == "</html>") {
      printf "%s", s
      s = ""
      break
    }

    m = match(tolower(s), /<!--|<(script|style|pre|code|link|meta)([ \t\r\n\/>]|$)/)
    if (m == 0) {
      printf "%s", s
      s = ""
      break
    }
    if (m > 1) {
      printf "%s", substr(s, 1, m - 1)
      s = substr(s, m)
    }

    if (substr(s, 1, 4) == "<!--") {
      endc = index(substr(s, 5), "-->")
      if (endc == 0) {
        printf "%s", s
        s = ""
        state = "COMMENT"
      } else {
        printf "%s", substr(s, 1, 4 + endc + 2)
        s = substr(s, 4 + endc + 3)
      }
      continue
    }

    gt = find_tag_end(s)
    if (gt == 0) {
      tag_buf = s
      state = "TAG_BUF"
      s = ""
      break
    }

    tag = substr(s, 1, gt)
    s = substr(s, gt + 1)

    tname = ""
    for (ti = 2; ti <= gt; ti++) {
      tch = substr(tag, ti, 1)
      if (tch ~ /[ \t\r\n\/>]/) break
      tname = tname tolower(tch)
    }

    if ((tname == "script" || tname == "style" || tname == "pre" || tname == "code") && substr(tag, gt - 1, 1) != "/") {
      printf "%s", tag
      state = "RAW"
      close_pat = "</" tname
      continue
    }

    if (tname == "link" || tname == "meta") {
      printf "%s", rewrite_tag(tag, tname, prev, next_origin)
      continue
    }

    printf "%s", tag
  }
}

END {
  if (state == "TAG_BUF" && length(tag_buf) > 0) {
    printf "%s", tag_buf
  }
  if (NR > 0 && has_eof_nl == "1") {
    printf "\n"
  }
  if (!changed) exit 10
}
'

TEXT_AWK_PROGRAM='
BEGIN {
  prev = ENVIRON["PREV_ORIGIN"]
  next_origin = ENVIRON["NEXT_ORIGIN"]
  has_eof_nl = ENVIRON["HAS_EOF_NL"]
  plen = length(prev)
  changed = 0
}

{
  if (NR > 1) printf "\n"
  rest = $0
  out = ""
  while ((pos = index(rest, prev)) > 0) {
    after_ch = substr(rest, pos + plen, 1)
    after_two = substr(rest, pos + plen + 1, 1)
    if (after_ch ~ /[A-Za-z0-9:-]/ || (after_ch == "." && after_two ~ /[A-Za-z0-9]/)) {
      out = out substr(rest, 1, pos + plen - 1)
      rest = substr(rest, pos + plen)
    } else {
      out = out substr(rest, 1, pos - 1) next_origin
      rest = substr(rest, pos + plen)
      changed = 1
    }
  }
  printf "%s%s", out, rest
}

END {
  if (NR > 0 && has_eof_nl == "1") {
    printf "\n"
  }
  if (!changed) exit 10
}
'

rewrite_with_awk() {
  target_file="$1"
  awk_program="$2"

  last_x=$(tail -c 1 "$target_file"; printf x)
  if [ "$last_x" = "$NL_X" ]; then
    has_eof_nl=1
  else
    has_eof_nl=0
  fi

  tmp_file="${target_file}.copalibre-tmp.$$"
  cp -p "$target_file" "$tmp_file"

  rc=0
  PREV_ORIGIN="$PREV_ORIGIN" NEXT_ORIGIN="$NEXT_ORIGIN" HAS_EOF_NL="$has_eof_nl" \
    awk "$awk_program" "$target_file" > "$tmp_file" || rc=$?

  if [ "$rc" -eq 0 ]; then
    mv -f "$tmp_file" "$target_file"
  elif [ "$rc" -eq 10 ]; then
    rm -f "$tmp_file"
  else
    rm -f "$tmp_file"
    return "$rc"
  fi
}

RAW_APP_URL="${COPALIBRE_APP_URL:-}"
if [ -z "$RAW_APP_URL" ]; then
  printf 'copalibre-web-entrypoint: warning: COPALIBRE_APP_URL is unset or empty; leaving static %s files unchanged.\n' "$WEB_ROOT" >&2
  exec_next "$@"
fi

if ! NEXT_ORIGIN=$(normalize_origin "$RAW_APP_URL"); then
  printf 'copalibre-web-entrypoint: warning: COPALIBRE_APP_URL (%s) is not a valid http(s) origin; leaving static %s files unchanged.\n' "$RAW_APP_URL" "$WEB_ROOT" >&2
  exec_next "$@"
fi

PREV_ORIGIN="$DEFAULT_ORIGIN"
if [ -f "$STATE_FILE" ] && [ -r "$STATE_FILE" ]; then
  raw_prev=$(awk 'NR == 1 { print; exit }' "$STATE_FILE" 2>/dev/null || true)
  if parsed_prev=$(normalize_origin "$raw_prev" 2>/dev/null); then
    PREV_ORIGIN="$parsed_prev"
  fi
fi

if [ "$PREV_ORIGIN" = "$NEXT_ORIGIN" ]; then
  exec_next "$@"
fi

list_file="${STATE_FILE}.files.$$"
state_dir=$(dirname "$STATE_FILE")
mkdir -p "$state_dir"
trap 'rm -f "$list_file"' EXIT INT TERM

for rel_dir in \
  help \
  es/help \
  fr/help \
  pt/help \
  it/help \
  de/help \
  ru/help \
  zh/help
do
  help_dir="${WEB_ROOT}/${rel_dir}"
  if [ -d "$help_dir" ]; then
    find "$help_dir" -type f -name '*.html' > "$list_file"
    while IFS= read -r html_file; do
      [ -n "$html_file" ] || continue
      rewrite_with_awk "$html_file" "$HTML_AWK_PROGRAM"
    done < "$list_file"
  fi
done
rm -f "$list_file"

for txt_file in \
  "${WEB_ROOT}/llms.txt" \
  "${WEB_ROOT}/llms-small.txt" \
  "${WEB_ROOT}/llms-full.txt"
do
  if [ -f "$txt_file" ]; then
    rewrite_with_awk "$txt_file" "$TEXT_AWK_PROGRAM"
  fi
done

if [ -d "${WEB_ROOT}/_llms-txt" ]; then
  for txt_file in "${WEB_ROOT}/_llms-txt/"*.txt; do
    if [ -f "$txt_file" ]; then
      rewrite_with_awk "$txt_file" "$TEXT_AWK_PROGRAM"
    fi
  done
fi

state_tmp="${STATE_FILE}.tmp.$$"
printf '%s\n' "$NEXT_ORIGIN" > "$state_tmp"
mv -f "$state_tmp" "$STATE_FILE"

trap - EXIT INT TERM
exec_next "$@"
