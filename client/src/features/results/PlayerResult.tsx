import type { GameView } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import { PaperCard } from '../../ui/PaperCard';
import { Confetti } from './Confetti';
import { place, points, votes } from './format';
import { RankingList } from './RankingList';

/** Resultado individual no celular: colocação, pontos, votos e a resposta mais votada. */
export function PlayerResult({ view }: { view: GameView }) {
  const result = view.me?.result;
  const me = view.players.find((player) => player.id === view.me?.playerId);
  if (!result || !me) return null;

  const champion = result.position === 1;
  const best = result.bestAnswer;

  return (
    <div className="relative flex flex-col gap-5">
      {champion && <Confetti pieces={20} />}

      <PaperCard color={champion ? 'postit' : 'white'} tilt={-1.2} tape="rgb(236 111 169 / 0.75)">
        <div className="flex flex-col items-center gap-2 text-center">
          <Avatar avatar={me.avatar} size="120px" label={`Avatar de ${me.name}`} />
          {champion && (
            <span className="anim-pop rotate-[-4deg] rounded-full border-3 border-ink bg-crayon-red px-4 py-0.5 font-hand text-2xl text-white">
              Campeão!
            </span>
          )}
          <h1 className="anim-slap m-0 text-[clamp(40px,12vw,56px)] leading-none">
            {place(result.position)}
          </h1>
          <p className="m-0 text-xl text-ink-soft">
            de {result.totalPlayers} {result.totalPlayers === 1 ? 'jogador' : 'jogadores'}
          </p>
        </div>
      </PaperCard>

      <dl className="m-0 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border-2 border-ink bg-white px-4 py-3">
          <dt className="text-lg text-ink-soft">Pontuação</dt>
          <dd className="m-0 font-hand text-3xl">{points(result.points)}</dd>
        </div>
        <div className="rounded-2xl border-2 border-ink bg-white px-4 py-3">
          <dt className="text-lg text-ink-soft">Votos recebidos</dt>
          <dd className="m-0 font-hand text-3xl">{votes(result.votesReceived)}</dd>
        </div>
        <div className="col-span-2 rounded-2xl border-2 border-ink bg-white px-4 py-3">
          <dt className="text-lg text-ink-soft">Respostas enviadas</dt>
          <dd className="m-0 font-hand text-3xl">
            {result.answersSubmitted} de {result.totalQuestions}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="melhor-resposta" className="flex flex-col gap-2">
        <h2 id="melhor-resposta" className="m-0 text-[26px]">
          Sua resposta mais votada
        </h2>
        {best ? (
          <PaperCard color="sky" tilt={1} tape={null}>
            <div className="flex flex-col gap-1">
              <span className="text-lg text-ink-soft">{best.question}</span>
              <span className="text-2xl leading-tight break-words">“{best.text}”</span>
              <span className="text-lg text-crayon-green">{votes(best.votes)}</span>
            </div>
          </PaperCard>
        ) : (
          <p className="m-0 text-xl text-ink-soft">
            Nenhuma resposta sua recebeu votos desta vez. Na próxima vai!
          </p>
        )}
      </section>

      {view.ranking && (
        <section aria-labelledby="ranking-celular" className="flex flex-col gap-2">
          <h2 id="ranking-celular" className="m-0 text-[26px]">
            Ranking
          </h2>
          <RankingList ranking={view.ranking} highlightId={me.id} size="20px" />
        </section>
      )}
    </div>
  );
}
