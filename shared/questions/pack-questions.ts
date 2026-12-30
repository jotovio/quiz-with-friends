import type { PackId } from '../game/types';

/*
 * Perguntas dos pacotes temáticos (Amigos, Família, Faculdade, Trabalho), por tipo e
 * classificação. Todas são originais do Quiz With Friends. O id de cada uma segue a posição na
 * lista, numa faixa própria do pacote (amigos 201+, família 301+, faculdade 401+, trabalho
 * 501+), para não esbarrar no banco geral (001 a 199). Acrescente perguntas novas sempre no fim
 * de cada lista e nunca reaproveite a posição de uma pergunta removida.
 *
 * Os enunciados de cartas têm uma lacuna (______) para receber qualquer carta de resposta.
 */

export interface PackSection {
  write: { normal: readonly string[]; adult: readonly string[] };
  vote: { normal: readonly string[]; adult: readonly string[] };
  cards: { normal: readonly string[]; adult: readonly string[] };
}

/** Início da faixa de ids de cada pacote (o primeiro id é base + 1). */
export const PACK_ID_BASE: Record<Exclude<PackId, 'geral'>, number> = {
  amigos: 200,
  familia: 300,
  faculdade: 400,
  trabalho: 500,
};

export const PACK_QUESTIONS: Record<Exclude<PackId, 'geral'>, PackSection> = {
  amigos: {
    write: {
      normal: [
        'Qual seria o nome do grupo de amigos se ele virasse uma banda?',
        'Qual é a regra secreta que todo grupo de amigos tem, mas ninguém fala?',
        'O que nunca pode faltar numa viagem com essa turma?',
        'Qual seria o slogan da próxima festa organizada por vocês?',
        'Invente a pior desculpa para não aparecer no aniversário de um amigo.',
        'Qual foi a decisão mais questionável já tomada às três da manhã?',
        'O que o grupo diria se tivesse que se descrever numa placa de estrada?',
        'Qual seria o prêmio do "amigo do ano" que ninguém quer ganhar?',
      ],
      adult: [
        'Qual é a mensagem mais perigosa para chegar no grupo depois da meia-noite?',
        'O que acontece na viagem da turma e nunca deveria chegar ao grupo da família?',
        'Qual seria o nome do drink oficial do grupo, e o que tem nele?',
        'Qual é a pior coisa para dizer quando um amigo apresenta o novo crush?',
        'Invente uma regra para a próxima festa que salvaria a reputação de todo mundo.',
        'Qual é a desculpa mais esfarrapada para explicar onde você dormiu?',
        'O que o seu melhor amigo jamais deveria contar no seu casamento?',
        'Qual seria o título da série sobre a pior ressaca da turma?',
      ],
    },
    vote: {
      normal: [
        'Quem é mais provável de chegar atrasado na própria festa surpresa?',
        'Quem é mais provável de esquecer o aniversário de um amigo e fingir que lembrou?',
        'Quem é mais provável de virar o fotógrafo oficial da viagem?',
        'Quem é mais provável de fazer amizade com um desconhecido na fila do banheiro?',
        'Quem é mais provável de organizar a viagem e esquecer a própria mala?',
        'Quem é mais provável de mandar áudio de cinco minutos no grupo?',
        'Quem é mais provável de chorar no fim de um filme de animação?',
        'Quem é mais provável de sumir da festa sem se despedir?',
      ],
      adult: [
        'Quem é mais provável de mandar mensagem para o ex depois da terceira cerveja?',
        'Quem é mais provável de acordar sem lembrar como chegou em casa?',
        'Quem é mais provável de ser expulso de uma festa e voltar fantasiado?',
        'Quem é mais provável de começar a dançar em cima da mesa?',
        'Quem é mais provável de beijar alguém do grupo e fingir que nada aconteceu?',
        'Quem é mais provável de perder o celular na balada toda semana?',
        'Quem é mais provável de terminar a noite cantando no karaokê sozinho?',
        'Quem é mais provável de esconder um rolo do grupo por meses?',
      ],
    },
    cards: {
      normal: [
        'O que mantém essa amizade de pé há tantos anos? ______.',
        'A próxima viagem da turma vai ter como tema ______.',
        'O assunto proibido no grupo de amigos é ______.',
        'O presente perfeito para o amigo que já tem tudo: ______.',
        'A foto que ninguém pode ver da última viagem mostra ______.',
        'O motivo da última briga no grupo foi ______.',
        'O plano para sábado era cinema, mas acabou em ______.',
        'Ninguém sabe, mas o grupo sobreviveu graças a ______.',
      ],
      adult: [
        'O que a turma encontrou no quarto do hotel na manhã seguinte? ______.',
        'A regra número um da despedida de solteiro: ______.',
        'A ressaca da última festa teve sabor de ______.',
        'O que fez a festa acabar às seis da manhã? ______.',
        'O segredo que ninguém do grupo vai levar para o túmulo é ______.',
        'A desculpa oficial para o sumiço de ontem: ______.',
        'O vídeo que circulou no grupo mostrava ______.',
        'A próxima festa vai ser proibida para menores por causa de ______.',
      ],
    },
  },

  familia: {
    write: {
      normal: [
        'Qual seria o lema da família se ela tivesse um brasão?',
        'O que sempre acontece no almoço de domingo, sem exceção?',
        'Qual é a pergunta que a tia sempre faz e ninguém quer responder?',
        'Invente uma tradição nova para o Natal da família.',
        'Qual seria o nome do reality show sobre essa família?',
        'O que o grupo da família manda todo dia às sete da manhã?',
        'Qual é o prato que só a avó sabe fazer, e qual é o ingrediente secreto?',
        'Qual seria a pior música para tocar na festa de bodas dos avós?',
      ],
      adult: [
        'Qual é o segredo de família que todo mundo sabe, mas finge que não?',
        'O que o tio fala depois da quinta cerveja no churrasco?',
        'Qual seria a pior notícia para dar no meio da ceia de Natal?',
        'O que realmente aconteceu na viagem de lua de mel dos seus pais?',
        'Qual é a fofoca de família mais escandalosa que poderia surgir hoje?',
        'O que vai causar a próxima briga pela herança?',
        'Qual é o apelido que ninguém da família pode saber de onde veio?',
        'O que a avó diria se lesse o seu histórico de buscas?',
      ],
    },
    vote: {
      normal: [
        'Quem é mais provável de chegar atrasado no almoço de domingo?',
        'Quem é mais provável de levar marmita para casa depois da festa?',
        'Quem é mais provável de dormir no sofá no meio da visita?',
        'Quem é mais provável de virar o técnico de informática da família?',
        'Quem é mais provável de esquecer o nome de um primo?',
        'Quem é mais provável de puxar a música no aniversário?',
        'Quem é mais provável de ser o neto favorito sem admitir?',
        'Quem é mais provável de ficar responsável pelo amigo secreto e se perder?',
      ],
      adult: [
        'Quem é mais provável de ser o assunto da fofoca no próximo almoço?',
        'Quem é mais provável de aparecer com um namoro novo em cada Natal?',
        'Quem é mais provável de beber demais na festa da família e fazer discurso?',
        'Quem é mais provável de brigar por política na mesa de jantar?',
        'Quem é mais provável de esconder uma tatuagem da avó?',
        'Quem é mais provável de pedir dinheiro emprestado e nunca devolver?',
        'Quem é mais provável de contar um segredo de família sem querer?',
        'Quem é mais provável de fugir da reunião de família com uma desculpa inventada?',
      ],
    },
    cards: {
      normal: [
        'O que a avó sempre guarda na bolsa? ______.',
        'O verdadeiro motivo do atraso no almoço de domingo: ______.',
        'O presente que o tio dá todo ano no amigo secreto é ______.',
        'A receita secreta da família leva ______.',
        'O que estragou a foto oficial da família? ______.',
        'A herança mais disputada da família é ______.',
        'O que a mãe faz quando ninguém atende o telefone? ______.',
        'Na viagem de férias, o carro da família quebrou por causa de ______.',
      ],
      adult: [
        'O que ninguém deveria encontrar no armário do tio? ______.',
        'A briga do último Natal começou por causa de ______.',
        'O assunto que fez a avó sair da mesa: ______.',
        'O segredo que a família esconde dos vizinhos é ______.',
        'O que realmente tinha no ponche da festa de família? ______.',
        'O motivo de o primo não ser mais convidado: ______.',
        'A carta que a avó deixou para ser aberta depois revelava ______.',
        'O verdadeiro motivo da viagem misteriosa do tio: ______.',
      ],
    },
  },

  faculdade: {
    write: {
      normal: [
        'Qual é a pior desculpa para entregar o trabalho atrasado?',
        'O que o professor pensa quando ninguém responde à pergunta dele?',
        'Invente o nome de uma matéria que todo curso deveria ter.',
        'Qual seria o lema do trabalho em grupo em que só uma pessoa trabalha?',
        'O que está escrito na última página do caderno de um estudante desesperado?',
        'Qual seria o tema da formatura mais estranha da história?',
        'O que acontece no grupo da turma na véspera da prova?',
        'Qual é a melhor estratégia para sobreviver à semana de provas?',
      ],
      adult: [
        'O que aconteceu na última festa da faculdade que ninguém pode contar?',
        'Qual é a pior coisa para mandar sem querer no grupo da turma com o professor?',
        'Qual seria o nome do bar oficial do curso?',
        'O que você faria para passar numa matéria impossível?',
        'Qual é a desculpa mais criativa para faltar a uma prova depois de uma festa?',
        'O que o veterano jurou que era tradição, mas era mentira?',
        'Qual seria o nome da atlética mais caótica do país?',
        'O que tinha de verdade na garrafa do calouro?',
      ],
    },
    vote: {
      normal: [
        'Quem é mais provável de estudar para a prova errada?',
        'Quem é mais provável de dormir na aula e acordar com o professor chamando?',
        'Quem é mais provável de fazer o trabalho em grupo inteiro sozinho?',
        'Quem é mais provável de entregar tudo um minuto antes do prazo?',
        'Quem é mais provável de virar professor da própria faculdade?',
        'Quem é mais provável de trocar de curso três vezes?',
        'Quem é mais provável de esquecer o nome do professor no fim do semestre?',
        'Quem é mais provável de chegar na prova sem caneta?',
      ],
      adult: [
        'Quem é mais provável de ir para a prova direto da festa?',
        'Quem é mais provável de ficar com alguém da turma e ter que fazer trabalho em grupo depois?',
        'Quem é mais provável de ser lembrado pela festa de calouros, e não pelas notas?',
        'Quem é mais provável de colar na prova e ser pego no último minuto?',
        'Quem é mais provável de virar lenda no bar da faculdade?',
        'Quem é mais provável de reprovar por falta mesmo morando ao lado do campus?',
        'Quem é mais provável de mandar e-mail para o professor às três da manhã?',
        'Quem é mais provável de esquecer o próprio TCC no Uber?',
      ],
    },
    cards: {
      normal: [
        'O que salvou a minha nota no fim do semestre? ______.',
        'O professor começou a aula falando sobre ______.',
        'O trabalho em grupo deu errado por causa de ______.',
        'O tema do meu TCC, no fundo, é ______.',
        'O que todo estudante leva na mochila: ______.',
        'A desculpa mais aceita na coordenação: ______.',
        'O cardápio do bandejão hoje: ______.',
        'A melhor parte da semana de provas é ______.',
      ],
      adult: [
        'O que tinha no quarto da república depois da festa? ______.',
        'A tradição secreta da atlética envolve ______.',
        'O verdadeiro motivo da falta na prova: ______.',
        'O que o calouro fez na primeira festa? ______.',
        'A cola mais criativa da história usava ______.',
        'A festa de formatura acabou mal por causa de ______.',
        'O que o professor viu no fundo da sala? ______.',
        'O motivo de a república ter sido despejada: ______.',
      ],
    },
  },

  trabalho: {
    write: {
      normal: [
        'Qual é a reunião mais inútil que poderia existir?',
        'O que o chefe quer dizer quando fala "só uma coisinha rápida"?',
        'Invente um cargo novo que toda empresa deveria ter.',
        'Qual seria o slogan da empresa se ela fosse honesta?',
        'O que sempre some da copa do escritório?',
        'Qual é a pior frase para começar um e-mail na segunda-feira?',
        'Qual seria o prêmio de funcionário do mês que ninguém quer receber?',
        'O que acontece na confraternização da firma todo ano?',
      ],
      adult: [
        'O que aconteceu na festa de fim de ano da firma que ainda é assunto?',
        'Qual é a pior mensagem para mandar sem querer para o chefe?',
        'O que você realmente pensa quando a reunião poderia ter sido um e-mail?',
        'Qual seria o nome do drink oficial do happy hour da empresa?',
        'Qual é a desculpa mais criativa para faltar na segunda depois do feriado?',
        'O que o RH nunca pode descobrir sobre a última confraternização?',
        'O que está escrito no rascunho do e-mail de demissão que você nunca mandou?',
        'Qual é a fofoca do escritório que derrubaria a empresa?',
      ],
    },
    vote: {
      normal: [
        'Quem é mais provável de esquecer o microfone ligado na reunião?',
        'Quem é mais provável de responder e-mail de férias?',
        'Quem é mais provável de levar bolo para a firma sem ninguém pedir?',
        'Quem é mais provável de virar chefe e mudar de personalidade?',
        'Quem é mais provável de chegar atrasado na própria apresentação?',
        'Quem é mais provável de criar uma planilha para organizar a vida pessoal?',
        'Quem é mais provável de fingir que está trabalhando com a câmera desligada?',
        'Quem é mais provável de puxar papo no elevador por cinco andares?',
      ],
      adult: [
        'Quem é mais provável de ser o assunto da festa da firma no dia seguinte?',
        'Quem é mais provável de mandar o chefe para aquele lugar e sair andando?',
        'Quem é mais provável de ter um rolo escondido com alguém do trabalho?',
        'Quem é mais provável de ir trabalhar de ressaca e ser promovido no mesmo dia?',
        'Quem é mais provável de reclamar do chefe no grupo errado?',
        'Quem é mais provável de beber demais no happy hour e cantar no karaokê?',
        'Quem é mais provável de pedir demissão por mensagem de áudio?',
        'Quem é mais provável de ser pego dormindo no banheiro da empresa?',
      ],
    },
    cards: {
      normal: [
        'A pauta da reunião de segunda-feira: ______.',
        'O segredo do sucesso do funcionário do mês é ______.',
        'O que travou o sistema da empresa? ______.',
        'O novo benefício da empresa: ______.',
        'O que o estagiário trouxe para o amigo secreto? ______.',
        'O motivo do atraso no relatório foi ______.',
        'A grande ideia do chefe para aumentar as vendas: ______.',
        'O que tem na gaveta da mesa do gerente? ______.',
      ],
      adult: [
        'O que aconteceu na sala de reunião depois do expediente? ______.',
        'O verdadeiro motivo da demissão do diretor: ______.',
        'O que o RH encontrou no histórico do computador? ______.',
        'A festa da firma terminou com ______.',
        'O vídeo da confraternização que vazou mostrava ______.',
        'O assunto do e-mail que foi para a empresa inteira: ______.',
        'O que o chefe faz no banheiro por quarenta minutos? ______.',
        'A desculpa para o atestado de segunda-feira: ______.',
      ],
    },
  },
};

/**
 * Perguntas do banco geral que também combinam com um pacote (sem duplicar o texto): a
 * mesma pergunta aparece nos dois pacotes, com o mesmo id.
 */
export const EXTRA_PACK_TAGS: Readonly<Record<string, readonly PackId[]>> = {
  wn006: ['amigos'],
  wn009: ['amigos', 'trabalho'],
  wn010: ['familia'],
  wn021: ['trabalho'],
  wn022: ['amigos'],
  wn033: ['trabalho', 'faculdade'],
  wn046: ['amigos'],
  cn003: ['trabalho'],
  cn015: ['faculdade'],
  cn025: ['familia'],
  cn031: ['faculdade'],
  cn049: ['familia'],
  vn015: ['trabalho'],
  vn020: ['familia'],
  vn030: ['faculdade'],
  vn055: ['trabalho'],
  ca011: ['familia'],
  ca026: ['trabalho'],
  ca038: ['trabalho'],
  va006: ['trabalho'],
  va024: ['amigos'],
  va001: ['amigos'],
};
