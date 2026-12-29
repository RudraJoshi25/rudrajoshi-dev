import { contact, type Env } from './contact';
/* Static files are served before this runs; only /api/* and unknown addresses arrive here. */
export default {
  fetch(request: Request, env: Env & { ASSETS: { fetch(r: Request): Promise<Response> } }) {
    return new URL(request.url).pathname === '/api/contact' ? contact(request, env) : env.ASSETS.fetch(request);
  },
};
