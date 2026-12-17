// Command caddy is Caddy with its standard modules and nothing else.
//
// It is compiled here so the web image ships patched dependencies. The
// raised versions are held in go.mod.
package main

import (
	_ "time/tzdata"

	caddycmd "github.com/caddyserver/caddy/v2/cmd"

	_ "github.com/caddyserver/caddy/v2/modules/standard"
)

func main() {
	caddycmd.Main()
}
