/**
 * @copalibre/routing — one place that knows what a thing's URL is, on every
 * surface.
 */

export {
  publicPath,
  homePath,
  controlPath,
  tvPath,
  publicStreamPath,
  tvStreamPath,
  viewQuery,
  validateRouteInput,
  RouteError,
  PRIMARY_LOCALE,
  type RouteInput,
  type ViewMode,
} from './paths.js';
export {
  buildSitemap,
  buildRobots,
  type SitemapEntry,
  type StaticSitemapEntry,
} from './discovery.js';
export { parseControlPath, type ControlRoute } from './control-path-parser.js';
