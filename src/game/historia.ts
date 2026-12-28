/**
 * Historia e finais de Mito Eve: Torre Vermelha (puro, sem React/Three.js).
 * Inclui ANDAR_TEXTO (andares 1..10), os 4 finais oficiais e a flag de violacao
 * de janela de protocolo do Caio para desbloqueio de `caio_salvo`.
 */

export type EndingId = 'caio_salvo' | 'vitoria' | 'sobrevivencia' | 'queda';

export interface FloorText {
  readonly floor: number;
  readonly code: string;
  readonly title: string;
  readonly subtitle: string;
  readonly speaker: 'Iara' | 'Caio' | 'A Síndica';
  readonly line: string;
  readonly hasCaioWindow: boolean;
}

export interface EndingSpec {
  readonly id: EndingId;
  readonly title: string;
  readonly epilogue: string;
}

export interface StoryFlags {
  /** Quantas janelas de protocolo do Caio foram respeitadas ate o fim. */
  caioWindowsRespected: number;
  /** True se o jogador violou ao menos 1 janela de protocolo do Caio. */
  violouJanelaCaio: boolean;
  /** True se o jogador derrotou o Nucleo no andar 10. */
  derrotouNucleo: boolean;
  /** True se o jogador chegou vivo ao fim (ex.: escapou/extraiu antes ou no andar 10). */
  sobreviveu: boolean;
}

export function createInitialStoryFlags(): StoryFlags {
  return {
    caioWindowsRespected: 0,
    violouJanelaCaio: false,
    derrotouNucleo: false,
    sobreviveu: true,
  };
}

export const ANDAR_TEXTO: Readonly<Record<number, FloorText>> = {
  1: {
    floor: 1,
    code: 'ANDAR -1',
    title: 'Teatro no Subsolo',
    subtitle: 'Delegacia 14 · 02h40',
    speaker: 'Iara',
    line: 'As mitocôndrias pararam de obedecer. E o farol da Torre está atrás da parede.',
    hasCaioWindow: false,
  },
  2: {
    floor: 2,
    code: 'ANDAR 01',
    title: 'Recepção Vazia',
    subtitle: 'Setor de Triagem · Fita Rompida',
    speaker: 'Caio',
    line: 'Iara, não force a comporta quando o alarme piscar. Espera o ciclo fechar.',
    hasCaioWindow: true,
  },
  3: {
    floor: 3,
    code: 'ANDAR 02',
    title: 'Arquivo de Prontuários',
    subtitle: 'Dossiês lacrados pela Administração',
    speaker: 'A Síndica',
    line: 'Cada corpo aqui assinou o termo sem ler o verso.',
    hasCaioWindow: false,
  },
  4: {
    floor: 4,
    code: 'ANDAR 03',
    title: 'Corredor de Manutenção',
    subtitle: 'Acesso restrito · Setor 4',
    speaker: 'Caio',
    line: 'Eles soltaram o Patrulheiro. Se ouvir o vidro trincar, não atire na minha sala.',
    hasCaioWindow: true,
  },
  5: {
    floor: 5,
    code: 'ANDAR 04',
    title: 'Sala de Controle',
    subtitle: 'Protótipo da Administração',
    speaker: 'A Síndica',
    line: 'Você acha que está investigando a Torre. Na verdade está sendo medida.',
    hasCaioWindow: false,
  },
  6: {
    floor: 6,
    code: 'ANDAR 05',
    title: 'Ala Hospitalar Suja',
    subtitle: 'Fluorescentes em curto',
    speaker: 'Caio',
    line: 'Ainda tenho pulso. Mantém o protocolo nas travas — é o único jeito de abrir por fora.',
    hasCaioWindow: true,
  },
  7: {
    floor: 7,
    code: 'ANDAR 06',
    title: 'Galeria dos Espelhos',
    subtitle: 'Contaminação avançada',
    speaker: 'Iara',
    line: 'As veias verdes não param de pulsar. O sinal vem do topo.',
    hasCaioWindow: false,
  },
  8: {
    floor: 8,
    code: 'ANDAR 07',
    title: 'Câmara de Contenção',
    subtitle: 'Vidro reforçado · Falha estrutural',
    speaker: 'Caio',
    line: 'Última trava antes do Núcleo. Se você não quebrar a janela, eu consigo sair.',
    hasCaioWindow: true,
  },
  9: {
    floor: 9,
    code: 'ANDAR 08',
    title: 'Antecâmara do Farol',
    subtitle: 'Luz vermelha constante',
    speaker: 'A Síndica',
    line: 'Desligue a arma e entregue o crachá. O andar final não perdoa hesitação.',
    hasCaioWindow: false,
  },
  10: {
    floor: 10,
    code: 'ANDAR 09',
    title: 'O Núcleo Vermelho',
    subtitle: 'Topo da Torre · 04h12',
    speaker: 'Iara',
    line: 'Acabou o protocolo. Agora sou eu contra o que sobrou aqui dentro.',
    hasCaioWindow: false,
  },
};

export const FINAIS: Readonly<Record<EndingId, EndingSpec>> = {
  caio_salvo: {
    id: 'caio_salvo',
    title: 'Protocolo Cumprido',
    epilogue:
      'O Núcleo silenciou e todas as travas cederam sem romper o vidro do Setor 4. Caio saiu vivo pela escada de serviço ao lado de Iara.',
  },
  vitoria: {
    id: 'vitoria',
    title: 'Farol Apagado',
    epilogue:
      'A Torre Vermelha perdeu o sinal antes do amanhecer. Uma das janelas cedeu durante a subida e a cabine de Caio permaneceu vazia.',
  },
  sobrevivencia: {
    id: 'sobrevivencia',
    title: 'Fuga do Subsolo',
    epilogue:
      'Iara alcançou a superfície antes do colapso completo. O relatório da Delegacia 14 foi arquivado pela Administração no dia seguinte.',
  },
  queda: {
    id: 'queda',
    title: 'Iara Caiu',
    epilogue:
      'A lanterna rolou pelo concreto úmido enquanto o zumbido da fluorescente cobria o corredor. A Torre continuou piscando.',
  },
};

/** Registra o desfecho de uma janela do Caio (respeitada vs violada). */
export function recordCaioWindow(flags: StoryFlags, respected: boolean): void {
  if (respected) {
    flags.caioWindowsRespected += 1;
  } else {
    flags.violouJanelaCaio = true;
  }
}

/** Resolve qual dos 4 finais corresponde ao estado final da run. */
export function resolveEnding(flags: StoryFlags): EndingSpec {
  if (!flags.sobreviveu) return FINAIS.queda;
  if (flags.derrotouNucleo) {
    if (!flags.violouJanelaCaio && flags.caioWindowsRespected >= 4) {
      return FINAIS.caio_salvo;
    }
    return FINAIS.vitoria;
  }
  return FINAIS.sobrevivencia;
}

export function getFloorText(floor: number): FloorText {
  const clamped = Math.max(1, Math.min(10, Math.round(floor)));
  return ANDAR_TEXTO[clamped];
}
