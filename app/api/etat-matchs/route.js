import { NextResponse } from 'next/server';

const NHL = 'https://api-web.nhle.com/v1';

// Demande à la LNH l'état des matchs d'une journée et l'équipe actuelle des joueurs choisis
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get('date') || '';
  const ids = (searchParams.get('ids') || '')
    .split(',').map((x) => x.trim())
    .filter((x) => /^\d{1,10}$/.test(x))
    .slice(0, 60);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'date invalide' }, { status: 400 });
  }

  // Matchs de la journée (toujours frais)
  let games = [];
  try {
    const res = await fetch(`${NHL}/score/${date}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      games = (data.games || []).map((g) => ({
        away: g.awayTeam && g.awayTeam.abbrev,
        home: g.homeTeam && g.homeTeam.abbrev,
        start: g.startTimeUTC,
        state: g.gameState,
        ppd: g.gameScheduleState === 'PPD',
      }));
    }
  } catch (e) {}

  // Équipe actuelle de chaque joueur (gardée en mémoire 6 heures)
  const teams = {};
  await Promise.all(ids.map(async (id) => {
    try {
      const res = await fetch(`${NHL}/player/${id}/landing`, { next: { revalidate: 21600 } });
      if (!res.ok) return;
      const p = await res.json();
      if (p.currentTeamAbbrev) teams[id] = p.currentTeamAbbrev;
    } catch (e) {}
  }));

  return NextResponse.json({ games, teams });
}