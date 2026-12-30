import type { GameView } from '../../../../shared/game/views';
import { Avatar } from '../../avatars/Avatar';
import { PaperCard } from '../../ui/PaperCard';
import { AwardsShelf, NightBoard } from './Awards';
import { Confetti } from './Confetti';
import { place, votes } from './format';
import { ScoringNote } from './ScoringNote';
import { RankingList } from './RankingList';

/** Resultado individual no celular: colocação, pontos, votos e a resposta mais votada. */
export function PlayerResult({ view }: { view: GameView }) {
  const result = view.me?.result;
  const me = view.players.find((player) => player.id === view.me?.playerId);
  if (!result || !me) return null;

  const champion = result.position === 1;
  const best = result.bestAnswer;
  const likely = view.mode === 'likely';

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
        <Stat
          label="Pontuação"
          value={result.points}
          unit={result.points === 1 ? 'ponto' : 'pontos'}
        />
        <Stat
          label="Votos recebidos"
          value={result.votesReceived}
          unit={result.votesReceived === 1 ? 'voto' : 'votos'}
        />
        <Stat
          label={
            likely
              ? 'Escolhas feitas'
              : view.mode === 'cards'
                ? 'Cartas jogadas'
                : view.mode === 'custom'
                  ? 'Perguntas respondidas'
                  : 'Respostas enviadas'
          }
          value={result.answersSubmitted}
          unit={`de ${result.totalQuestions}`}
        />
        <Stat
          label="Pontos de bônus"
          value={result.bonusPoints}
          unit={result.bonusPoints === 1 ? 'ponto' : 'pontos'}
        />
      </dl>
      <ScoringNote mode={view.mode} className="text-lg" />

      <section aria-labelledby="melhor-resposta" className="flex flex-col gap-2">
        <h2 id="melhor-resposta" className="m-0 text-[26px]">
          {likely
            ? 'Onde mais escolheram você'
            : view.mode === 'cards'
              ? 'Sua carta mais votada'
              : view.mode === 'custom'
                ? 'Seu melhor momento'
                : 'Sua resposta mais votada'}
        </h2>
        {best ? (
          <PaperCard color="sky" tilt={1} tape={null}>
            <div className="flex flex-col gap-1">
              <span
                className={`whitespace-pre-line ${best.text === null ? 'text-2xl leading-tight' : 'text-lg text-ink-soft'}`}
              >
                {best.question}
              </span>
              {best.text !== null && (
                <span className="text-2xl leading-tight break-words">“{best.text}”</span>
              )}
              <span className="text-lg text-ink-green">{votes(best.votes)}</span>
            </div>
          </PaperCard>
        ) : (
          <p className="m-0 text-xl text-ink-soft">
            {likely
              ? 'Ninguém escolheu você desta vez. Na próxima vai!'
              : 'Você não recebeu votos desta vez. Na próxima vai!'}
          </p>
        )}
      </section>

      <AwardsShelf awards={view.awards} players={view.players} size="18px" />

      {(view.night?.matches ?? 0) >= 2 && (
        <NightBoard night={view.night} highlightId={me.id} size="18px" />
      )}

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

/** Um número grande com a unidade pequena ao lado, para caber em telas estreitas. */
function Stat({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="min-w-0 rounded-2xl border-2 border-ink bg-white px-3 py-3">
      <dt className="text-base leading-tight text-ink-soft">{label}</dt>
      <dd className="m-0 flex flex-wrap items-baseline justify-center gap-x-1.5">
        <span className="font-hand text-4xl leading-none">{value}</span>
        <span className="text-lg">{unit}</span>
      </dd>
    </div>
  );
}
