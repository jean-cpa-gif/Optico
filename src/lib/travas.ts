import { Operacao, Trava } from '@/types';

export function getHojeLocalISO(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function getDataEfetivaTrava(trava: Trava, vencimentoOperacao?: string): string {
  return trava.dataLimite || trava.vencimentoReferencia || vencimentoOperacao || '';
}

export function calcularCustoBrutoTrava(trava: Trava): number {
  return (trava.custoUnitario || 0) * (trava.quantidade || 0);
}

export function calcularCustoLiquidoTrava(trava: Trava): number {
  return calcularCustoBrutoTrava(trava) - (trava.valorRecebido || 0);
}

export function calcularCustoLiquidoTravas(travas?: Trava[] | null): number {
  if (!travas || travas.length === 0) return 0;
  return travas.reduce((acc, t) => acc + calcularCustoLiquidoTrava(t), 0);
}

export function calcularCustoBrutoTravas(travas?: Trava[] | null): number {
  if (!travas || travas.length === 0) return 0;
  return travas.reduce((acc, t) => acc + calcularCustoBrutoTrava(t), 0);
}

export function calcularValorRecebidoTravas(travas?: Trava[] | null): number {
  if (!travas || travas.length === 0) return 0;
  return travas.reduce((acc, t) => acc + (t.valorRecebido || 0), 0);
}

export interface AvisoTrava {
  tipo: 'vencida' | 'vence_antes' | 'parcial';
  texto: string;
}

export interface ResumoTravas {
  temTravas: boolean;
  custoBrutoTotal: number;
  valorRecebidoTotal: number;
  custoLiquidoTotal: number;
  quantidadeTravada: number;
  premioAposTrava: number;
  breakevenComTrava: number;
  perdaMaxima: number | null;
  aviso: AvisoTrava | null;
}

export function calcularResumoTravas(op: Operacao, hojeISO: string = getHojeLocalISO()): ResumoTravas {
  const travas = Array.isArray(op.travas) ? op.travas : [];
  const temTravas = travas.length > 0;
  const custoBrutoTotal = calcularCustoBrutoTravas(travas);
  const valorRecebidoTotal = calcularValorRecebidoTravas(travas);
  const custoLiquidoTotal = custoBrutoTotal - valorRecebidoTotal;
  const quantidadeTravada = travas.reduce((acc, t) => acc + (t.quantidade || 0), 0);
  const premioAposTrava = op.premioLiquidoAcumulado - custoLiquidoTotal;
  const breakevenComTrava = op.quantidadeAtual > 0 ? premioAposTrava / op.quantidadeAtual : 0;

  if (!temTravas) {
    return {
      temTravas: false,
      custoBrutoTotal: 0,
      valorRecebidoTotal: 0,
      custoLiquidoTotal: 0,
      quantidadeTravada: 0,
      premioAposTrava: op.premioLiquidoAcumulado,
      breakevenComTrava: op.quantidadeAtual > 0 ? op.premioLiquidoAcumulado / op.quantidadeAtual : 0,
      perdaMaxima: null,
      aviso: null,
    };
  }

  let aviso: AvisoTrava | null = null;
  let temVencida = false;
  let temVenceAntes = false;

  for (const t of travas) {
    const dataTrava = getDataEfetivaTrava(t, op.vencimentoAtual);
    if (dataTrava) {
      if (dataTrava < hojeISO) {
        temVencida = true;
      } else if (op.vencimentoAtual && dataTrava < op.vencimentoAtual) {
        temVenceAntes = true;
      }
    }
  }

  if (temVencida) {
    aviso = { tipo: 'vencida', texto: 'Trava vencida' };
  } else if (temVenceAntes) {
    aviso = { tipo: 'vence_antes', texto: 'Trava vence antes da operação' };
  } else if (quantidadeTravada < op.quantidadeAtual) {
    aviso = {
      tipo: 'parcial',
      texto: `Trava parcial: ${quantidadeTravada.toLocaleString('pt-BR')} de ${op.quantidadeAtual.toLocaleString('pt-BR')}`,
    };
  }

  let perdaMaxima: number | null = null;
  if (!aviso && op.direcaoInicial === 'V' && op.quantidadeAtual > 0 && op.strikeAtual > 0) {
    const travasComStrike = travas.filter(
      (t): t is Trava & { strike: number } => t.strike !== null && t.strike !== undefined && t.strike > 0
    );
    const qtdCobertaComStrike = travasComStrike.reduce((acc, t) => acc + (t.quantidade || 0), 0);

    if (qtdCobertaComStrike >= op.quantidadeAtual && travasComStrike.length > 0) {
      // Ordena pelas travas mais próximas do strike (maior proteção primeiro)
      // PUT: maior strike protege mais; CALL: menor strike protege mais
      const ordenadas = [...travasComStrike].sort((a, b) =>
        op.tipoOpcao === 'PUT' ? b.strike - a.strike : a.strike - b.strike
      );

      let restante = op.quantidadeAtual;
      let diferencaStrikesTotal = 0;

      for (const t of ordenadas) {
        if (restante <= 0) break;
        const qtdUsada = Math.min(restante, t.quantidade);
        const difUnitaria =
          op.tipoOpcao === 'PUT'
            ? op.strikeAtual - t.strike
            : t.strike - op.strikeAtual;
        diferencaStrikesTotal += difUnitaria * qtdUsada;
        restante -= qtdUsada;
      }

      const bruto = diferencaStrikesTotal - premioAposTrava;
      perdaMaxima = Math.max(0, bruto);
    }
  }

  return {
    temTravas: true,
    custoBrutoTotal,
    valorRecebidoTotal,
    custoLiquidoTotal,
    quantidadeTravada,
    premioAposTrava,
    breakevenComTrava,
    perdaMaxima,
    aviso,
  };
}
