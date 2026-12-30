export const STORAGE_KEY_VENCIMENTOS = 'opcoes-control-vencimentos';

export type VencimentosEditadosMap = Record<string, string>; // { "2027-01": "2027-01-15" }

export interface ItemVencimento {
  chaveMes: string; // "YYYY-MM"
  ano: number;
  mes: number; // 1..12
  label: string; // "Janeiro/2027"
  dataISO: string; // "YYYY-MM-DD"
  dataBR: string; // "DD/MM/YYYY"
  dataAutomaticaISO: string; // "YYYY-MM-DD"
  editado: boolean;
}

const NOMES_MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const REGEX_CHAVE_MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const REGEX_DATA_ISO = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function getHojeLocalISO(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function isDataISOValida(iso: string): boolean {
  if (!REGEX_DATA_ISO.test(iso)) return false;
  const [anoStr, mesStr, diaStr] = iso.split('-');
  const ano = Number(anoStr);
  const mes = Number(mesStr);
  const dia = Number(diaStr);
  const d = new Date(ano, mes - 1, dia);
  return d.getFullYear() === ano && d.getMonth() === mes - 1 && d.getDate() === dia;
}

export function formatarDataBR(iso: string): string {
  const [ano, mes, dia] = iso.split('-');
  if (!ano || !mes || !dia) return iso;
  return `${dia}/${mes}/${ano}`;
}

export function parseDataBRParaISO(br: string): string | null {
  const match = br.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [, diaStr, mesStr, anoStr] = match;
  const iso = `${anoStr}-${mesStr}-${diaStr}`;
  return isDataISOValida(iso) ? iso : null;
}

export function formatarChaveMes(ano: number, mes: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}`;
}

export function formatarLabelMes(chaveMes: string): string {
  const [anoStr, mesStr] = chaveMes.split('-');
  const mesIdx = Number(mesStr) - 1;
  if (!anoStr || Number.isNaN(mesIdx) || mesIdx < 0 || mesIdx > 11) return chaveMes;
  return `${NOMES_MESES[mesIdx]}/${anoStr}`;
}

export function adicionarMeses(ano: number, mes: number, delta: number): { ano: number; mes: number } {
  const totalMeses = ano * 12 + (mes - 1) + delta;
  const novoAno = Math.floor(totalMeses / 12);
  const novoMes = ((totalMeses % 12) + 12) % 12 + 1;
  return { ano: novoAno, mes: novoMes };
}

/**
 * Calcula a terceira sexta-feira do mês usando exclusivamente data local.
 */
export function calcularTerceiraSextaISO(ano: number, mes: number): string {
  const primeiroDia = new Date(ano, mes - 1, 1);
  const diaSemana = primeiroDia.getDay(); // 0=Dom ... 5=Sex ... 6=Sáb
  const diasAtePrimeiraSexta = (5 - diaSemana + 7) % 7;
  const diaTerceiraSexta = 1 + diasAtePrimeiraSexta + 14;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(diaTerceiraSexta).padStart(2, '0')}`;
}

export function sanitizarVencimentosEditados(raw: unknown): VencimentosEditadosMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const limpo: VencimentosEditadosMap = {};
  for (const [chave, valor] of Object.entries(raw as Record<string, unknown>)) {
    if (REGEX_CHAVE_MES.test(chave) && typeof valor === 'string' && isDataISOValida(valor)) {
      limpo[chave] = valor;
    }
  }
  return limpo;
}

export function carregarVencimentosEditados(): VencimentosEditadosMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_VENCIMENTOS);
    if (!raw) return {};
    return sanitizarVencimentosEditados(JSON.parse(raw));
  } catch (e) {
    console.error('Erro ao ler vencimentos salvos', e);
    return {};
  }
}

export function salvarVencimentosEditados(editados: VencimentosEditadosMap): void {
  try {
    const limpo = sanitizarVencimentosEditados(editados);
    localStorage.setItem(STORAGE_KEY_VENCIMENTOS, JSON.stringify(limpo));
  } catch (e) {
    console.error('Erro ao salvar vencimentos', e);
  }
}

export function getDataVencimentoDoMes(chaveMes: string, editados: VencimentosEditadosMap): string {
  const salvo = editados[chaveMes];
  if (salvo && isDataISOValida(salvo)) {
    return salvo;
  }
  const [anoStr, mesStr] = chaveMes.split('-');
  return calcularTerceiraSextaISO(Number(anoStr), Number(mesStr));
}

/**
 * Retorna sempre os próximos 12 vencimentos não vencidos (>= hojeISO).
 * Datas editadas pelo usuário são preservadas e nunca sobrescritas.
 */
export function obterProximos12Vencimentos(
  editados: VencimentosEditadosMap = carregarVencimentosEditados(),
  hojeISO: string = getHojeLocalISO()
): ItemVencimento[] {
  const [anoHojeStr, mesHojeStr] = hojeISO.split('-');
  let ano = Number(anoHojeStr);
  let mes = Number(mesHojeStr);

  const lista: ItemVencimento[] = [];
  let iteracoes = 0;

  while (lista.length < 12 && iteracoes < 36) {
    const chaveMes = formatarChaveMes(ano, mes);
    const dataAutomaticaISO = calcularTerceiraSextaISO(ano, mes);
    const valorEditado = editados[chaveMes];
    const editado = Boolean(valorEditado && isDataISOValida(valorEditado));
    const dataISO = editado ? valorEditado : dataAutomaticaISO;

    if (dataISO >= hojeISO) {
      lista.push({
        chaveMes,
        ano,
        mes,
        label: formatarLabelMes(chaveMes),
        dataISO,
        dataBR: formatarDataBR(dataISO),
        dataAutomaticaISO,
        editado,
      });
    }

    const prox = adicionarMeses(ano, mes, 1);
    ano = prox.ano;
    mes = prox.mes;
    iteracoes += 1;
  }

  return lista;
}

/**
 * Retorna o vencimento do mês seguinte ao da data de vencimento informada.
 */
export function obterVencimentoMesSeguinte(
  dataOperacaoISO: string,
  editados: VencimentosEditadosMap = carregarVencimentosEditados()
): ItemVencimento {
  if (isDataISOValida(dataOperacaoISO)) {
    const [anoStr, mesStr] = dataOperacaoISO.split('-');
    const { ano, mes } = adicionarMeses(Number(anoStr), Number(mesStr), 1);
    const chaveMes = formatarChaveMes(ano, mes);
    const dataAutomaticaISO = calcularTerceiraSextaISO(ano, mes);
    const valorEditado = editados[chaveMes];
    const editado = Boolean(valorEditado && isDataISOValida(valorEditado));
    const dataISO = editado ? valorEditado : dataAutomaticaISO;
    return {
      chaveMes,
      ano,
      mes,
      label: formatarLabelMes(chaveMes),
      dataISO,
      dataBR: formatarDataBR(dataISO),
      dataAutomaticaISO,
      editado,
    };
  }

  const proximos = obterProximos12Vencimentos(editados);
  return proximos[0];
}
