import { renderRouteOgCard } from '../../lib/og-card';

export const dynamic = 'force-static';

export async function GET(): Promise<Response> {
  return renderRouteOgCard('writing');
}
