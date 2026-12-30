import React, { useState, useEffect, useMemo } from 'react';
import { X, AlertTriangle, Scissors } from 'lucide-react';
import { Operacao, EventoOperacao } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { calcularCustoLiquidoTravas } from '@/lib/travas';
import { obterProximos12Vencimentos } from '@/lib/vencimentos';

// ==========================================
// MODAL: AUMENTAR POSIÇÃO
// ==========================================
interface ModalAumentarPosicaoProps {
  op: Operacao;
  onClose: () => void;
  onConfirm: (quantidade: number, preco: number, data: string) => void;
}

export function ModalAumentarPosicao({ op, onClose, onConfirm }: ModalAumentarPosicaoProps) {
  const [quantidade, setQuantidade] = useState('100');
  const [preco, setPreco] = useState('');
  const [data, setData] = useState(new Date().toISOString().split('T')[0]);
  const [tipoAjuste, setTipoAjuste] = useState<'aumento' | 'reducao'>('aumento');

  const parsedQty = parseInt(quantidade, 10) || 0;
  
  // Se o usuário digitou um número negativo, tratamos automaticamente como redução.
  const effectiveTipo = parsedQty < 0 ? 'reducao' : tipoAjuste;
  
  // Calculamos a quantidade com o sinal correto.
  const qty = effectiveTipo === 'reducao' ? -Math.abs(parsedQty) : Math.abs(parsedQty);
  const prc = parseFloat(preco) || 0;

  const isVenda = op.direcaoInicial === 'V';
  const valorFinanceiroDaAdicao = qty * prc;
  
  let novoPremioAcumulado = op.premioLiquidoAcumulado;
  if (isVenda) {
    novoPremioAcumulado += valorFinanceiroDaAdicao;
  } else {
    novoPremioAcumulado -= valorFinanceiroDaAdicao;
  }

  const novaQuantidade = op.quantidadeAtual + qty;
  const novoPrecoMedio = novaQuantidade > 0 ? Math.abs(novoPremioAcumulado) / novaQuantidade : 0;

  const erroExcessoReducao = effectiveTipo === 'reducao' && Math.abs(qty) > op.quantidadeAtual;
  const isButtonDisabled = qty === 0 || prc <= 0 || erroExcessoReducao;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-lg max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800 animate-fade-in">
        <div className="flex justify-between items-center p-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            Ajustar Posição em {op.ativo}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="p-4 space-y-4">
          {/* Seletor de Tipo de Ajuste */}
          <div className="flex bg-slate-100 dark:bg-slate-800/60 p-1 rounded border border-slate-200/40 dark:border-slate-700/40">
            <button
              type="button"
              onClick={() => {
                setTipoAjuste('aumento');
                if (parsedQty < 0) {
                  setQuantidade(Math.abs(parsedQty).toString());
                }
              }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-sm transition-all cursor-pointer text-center ${
                effectiveTipo === 'aumento'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              Aumentar Posição
            </button>
            <button
              type="button"
              onClick={() => setTipoAjuste('reducao')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-sm transition-all cursor-pointer text-center ${
                effectiveTipo === 'reducao'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              Diminuir Posição
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                {effectiveTipo === 'reducao' ? 'Quantidade a Reduzir' : 'Quantidade a Adicionar'}
              </label>
              <input 
                type="number" step="1" required value={quantidade} 
                onChange={(e) => setQuantidade(e.target.value)}
                className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder={effectiveTipo === 'reducao' ? 'Ex: 100' : 'Ex: 100'}
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                {isVenda 
                  ? (effectiveTipo === 'reducao' ? 'Preço de Recompra (R$)' : 'Preço de Venda (R$)')
                  : (effectiveTipo === 'reducao' ? 'Preço de Venda (R$)' : 'Preço de Compra (R$)')
                }
              </label>
              <input 
                type="number" step="0.01" min="0" required value={preco} onChange={(e) => setPreco(e.target.value)}
                className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder="Ex: 1.50"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Data do Ajuste</label>
            <input 
              type="date" required value={data} onChange={(e) => setData(e.target.value)}
              className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Erro de Excesso de Redução */}
          {erroExcessoReducao && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-rose-700 dark:text-rose-400 rounded text-xs flex gap-2 items-start">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                A quantidade a reduzir ({Math.abs(qty)}) é maior do que a quantidade atualmente aberta nesta operação ({op.quantidadeAtual} un).
              </span>
            </div>
          )}

          <div className="bg-amber-50/50 dark:bg-amber-950/10 p-3.5 rounded border border-amber-200/50 dark:border-amber-900/20 space-y-2">
            <h4 className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Preview do Novo Estado</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-slate-400">Quantidade Atual:</p>
                <p className="font-semibold text-slate-700 dark:text-slate-300">{op.quantidadeAtual} un</p>
              </div>
              <div>
                <p className="text-slate-400">Nova Quantidade:</p>
                <p className="font-bold font-mono text-slate-800 dark:text-slate-200">
                  {novaQuantidade} un
                </p>
              </div>
              <div>
                <p className="text-slate-400">Novo Preço Médio:</p>
                <p className="font-bold font-mono text-slate-800 dark:text-slate-200">{formatCurrency(novoPrecoMedio)}</p>
              </div>
              <div>
                <p className="text-slate-400">Novo Prêmio Acumulado:</p>
                <p className={`font-bold font-mono ${novoPremioAcumulado >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {formatCurrency(novoPremioAcumulado)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
          <button onClick={onClose} className="flex-1 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm cursor-pointer text-center">
            Cancelar
          </button>
          <button 
            onClick={() => !isButtonDisabled && onConfirm(qty, prc, data)} 
            disabled={isButtonDisabled}
            className="flex-1 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-bold rounded-sm text-xs transition-colors shadow-sm cursor-pointer text-center"
          >
            {effectiveTipo === 'reducao' ? 'Confirmar Redução' : 'Confirmar Aumento'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: DIVIDIR OPERAÇÃO
// ==========================================
interface ModalDividirOperacaoProps {
  op: Operacao;
  onClose: () => void;
  onConfirm: (quantidadeSeparada: number) => void;
}

export function ModalDividirOperacao({ op, onClose, onConfirm }: ModalDividirOperacaoProps) {
  // Default to half the current quantity (rounded down to integer)
  const defaultSep = Math.max(1, Math.floor(op.quantidadeAtual / 2));
  const [quantidadeSeparadaStr, setQuantidadeSeparadaStr] = useState(defaultSep.toString());

  const parsedSeparada = parseInt(quantidadeSeparadaStr, 10);
  const quantidadeSeparada = isNaN(parsedSeparada) ? 0 : parsedSeparada;

  const quantidadeTotal = op.quantidadeAtual;
  const quantidadeRestante = quantidadeTotal - quantidadeSeparada;

  const ehInvalidoMenorOuIgualZero = quantidadeSeparada <= 0;
  const ehInvalidoMaiorOuIgualTotal = quantidadeSeparada >= quantidadeTotal;
  const isInvalid = ehInvalidoMenorOuIgualZero || ehInvalidoMaiorOuIgualTotal;

  const proporcao = quantidadeTotal > 0 && !isInvalid ? (quantidadeSeparada / quantidadeTotal) : 0;
  const proporcaoRestante = 1 - proporcao;

  const premioTotal = op.premioLiquidoAcumulado;
  const premioRestante = premioTotal * proporcaoRestante;
  const premioNova = premioTotal * proporcao;

  const travasOriginais = op.travas || [];
  const temTravas = travasOriginais.length > 0;
  const travasRestantes = temTravas && !isInvalid
    ? travasOriginais
        .map(t => {
          const qtdNova = Math.round(t.quantidade * proporcao);
          const qtdRestante = t.quantidade - qtdNova;
          const vrNova = Math.round((t.valorRecebido || 0) * proporcao * 100) / 100;
          const vrRestante = Math.round(((t.valorRecebido || 0) - vrNova) * 100) / 100;
          return { ...t, quantidade: qtdRestante, valorRecebido: vrRestante };
        })
        .filter(t => t.quantidade > 0)
    : [];
  const travasNovas = temTravas && !isInvalid
    ? travasOriginais
        .map(t => {
          const qtdNova = Math.round(t.quantidade * proporcao);
          const vrNova = Math.round((t.valorRecebido || 0) * proporcao * 100) / 100;
          return { ...t, quantidade: qtdNova, valorRecebido: vrNova };
        })
        .filter(t => t.quantidade > 0)
    : [];
  const custoTravaRestante = calcularCustoLiquidoTravas(travasRestantes);
  const custoTravaNova = calcularCustoLiquidoTravas(travasNovas);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-lg max-w-lg w-full shadow-xl border border-slate-200 dark:border-slate-800 animate-fade-in">
        <div className="flex justify-between items-center p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 rounded-sm">
              <Scissors className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Dividir Operação
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {op.ativo} ({op.quantidadeAtual} contratos • Breakeven: {formatCurrency(op.precoMedioAtual)})
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <p className="text-xs leading-relaxed bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200/60 dark:border-sky-900/30 p-3 rounded text-slate-700 dark:text-slate-300">
            Isso vai dividir esta operação em duas, mantendo o breakeven proporcional em ambas. Você poderá rolar ou encerrar cada uma de forma independente depois.
          </p>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Quantidade a separar em uma nova operação
              </label>
              <span className="text-[11px] font-mono text-slate-500">
                Total disponível: <strong className="text-slate-700 dark:text-slate-300">{quantidadeTotal.toLocaleString('pt-BR')}</strong> un
              </span>
            </div>
            <input 
              type="number" 
              step="1" 
              min="1" 
              max={quantidadeTotal - 1}
              required 
              value={quantidadeSeparadaStr} 
              onChange={(e) => setQuantidadeSeparadaStr(e.target.value)}
              className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
              placeholder="Ex: 1100"
            />
            {/* Quick buttons: 25%, 50%, 75% */}
            <div className="flex gap-1.5 mt-2">
              {[0.25, 0.5, 0.75].map(fraction => {
                const qtd = Math.floor(quantidadeTotal * fraction);
                if (qtd <= 0 || qtd >= quantidadeTotal) return null;
                return (
                  <button
                    key={fraction}
                    type="button"
                    onClick={() => setQuantidadeSeparadaStr(qtd.toString())}
                    className="px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    {(fraction * 100)}% ({qtd.toLocaleString('pt-BR')})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Validation warnings */}
          {ehInvalidoMaiorOuIgualTotal && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-rose-700 dark:text-rose-400 rounded text-xs flex gap-2 items-start">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                A quantidade a separar deve ser menor que a quantidade total ({quantidadeTotal.toLocaleString('pt-BR')} un), de forma que reste pelo menos 1 contrato na operação original.
              </span>
            </div>
          )}

          {ehInvalidoMenorOuIgualZero && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-rose-700 dark:text-rose-400 rounded text-xs flex gap-2 items-start">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Informe uma quantidade válida maior que 0.
              </span>
            </div>
          )}

          {/* Summary / Resulting state preview */}
          {!isInvalid && (
            <div className="space-y-3">
              <div className="p-2.5 bg-slate-100 dark:bg-slate-800/60 rounded text-xs font-semibold text-slate-700 dark:text-slate-200 text-center">
                Operação original ficará com <span className="text-sky-600 dark:text-sky-400 font-mono font-bold">{quantidadeRestante.toLocaleString('pt-BR')} un</span> — Nova operação ficará com <span className="text-sky-600 dark:text-sky-400 font-mono font-bold">{quantidadeSeparada.toLocaleString('pt-BR')} un</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Original remaining */}
                <div className="p-3 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/60 dark:border-slate-700/60">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Operação Original (Permanece)
                    </span>
                    <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700 rounded text-slate-700 dark:text-slate-300">
                      {(proporcaoRestante * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Quantidade:</span>
                      <span className="font-bold font-mono text-slate-800 dark:text-slate-200">{quantidadeRestante.toLocaleString('pt-BR')} un</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Breakeven:</span>
                      <span className="font-bold font-mono text-slate-800 dark:text-slate-200">{formatCurrency(op.precoMedioAtual)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Prêmio Proporcional:</span>
                      <span className={`font-bold font-mono ${premioRestante >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatCurrency(premioRestante)}
                      </span>
                    </div>
                    {temTravas && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Custo Trava:</span>
                        <span className="font-bold font-mono text-rose-600 dark:text-rose-400">
                          -{formatCurrency(custoTravaRestante)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* New separated */}
                <div className="p-3 rounded border border-sky-200 dark:border-sky-800/60 bg-sky-50/30 dark:bg-sky-950/20 space-y-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-sky-200/60 dark:border-sky-800/60">
                    <span className="text-[10px] font-bold text-sky-700 dark:text-sky-400 uppercase tracking-wider">
                      Nova Operação (Separada)
                    </span>
                    <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 bg-sky-200/60 dark:bg-sky-900/60 text-sky-800 dark:text-sky-300 rounded">
                      {(proporcao * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Quantidade:</span>
                      <span className="font-bold font-mono text-slate-800 dark:text-slate-200">{quantidadeSeparada.toLocaleString('pt-BR')} un</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Breakeven:</span>
                      <span className="font-bold font-mono text-slate-800 dark:text-slate-200">{formatCurrency(op.precoMedioAtual)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Prêmio Proporcional:</span>
                      <span className={`font-bold font-mono ${premioNova >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {formatCurrency(premioNova)}
                      </span>
                    </div>
                    {temTravas && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Custo Trava:</span>
                        <span className="font-bold font-mono text-rose-600 dark:text-rose-400">
                          -{formatCurrency(custoTravaNova)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
          <button 
            type="button" 
            onClick={onClose} 
            className="flex-1 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm cursor-pointer"
          >
            Cancelar
          </button>
          <button 
            type="button"
            onClick={() => !isInvalid && onConfirm(quantidadeSeparada)} 
            disabled={isInvalid}
            className="flex-1 py-1.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold rounded-sm text-xs transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Scissors className="w-3.5 h-3.5" />
            Confirmar Divisão
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: EDITAR OPERAÇÃO COMPLETAMENTE
// ==========================================
interface ModalEditarOperacaoProps {
  op: Operacao;
  onClose: () => void;
  onConfirm: (campos: Partial<Operacao>) => void;
  gruposExistentes?: string[];
}

export function ModalEditarOperacao({ op, onClose, onConfirm, gruposExistentes = [] }: ModalEditarOperacaoProps) {
  const [ativo, setAtivo] = useState(op.ativo);
  const [tipoOpcao, setTipoOpcao] = useState(op.tipoOpcao);
  const [direcaoInicial, setDirecaoInicial] = useState(op.direcaoInicial);
  const [strikeInicial, setStrikeInicial] = useState(op.strikeInicial > 0 ? op.strikeInicial.toString() : '');
  const [quantidadeInicial, setQuantidadeInicial] = useState(op.quantidadeInicial.toString());
  const [precoMedioOriginal, setPrecoMedioOriginal] = useState(op.precoMedioOriginal.toString());
  const [dataAbertura, setDataAbertura] = useState(op.dataAbertura);
  const [vencimentoAtual, setVencimentoAtual] = useState(op.vencimentoAtual);
  const proximosVencimentos = useMemo(() => obterProximos12Vencimentos(), []);
  const mesVencimentoSelecionado = proximosVencimentos.find(v => v.dataISO === vencimentoAtual)?.chaveMes || '';
  const [status, setStatus] = useState(op.status);
  const [grupoEstrategia, setGrupoEstrategia] = useState(op.grupoEstrategia || '');
  
  // closed operation parameters
  const [precoEncerramento, setPrecoEncerramento] = useState(op.precoEncerramento?.toString() || '');
  const [dataEncerramento, setDataEncerramento] = useState(op.dataEncerramento || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const campos: Partial<Operacao> = {
      ativo: ativo.trim().toUpperCase(),
      tipoOpcao,
      direcaoInicial,
      strikeInicial: strikeInicial.trim() ? (parseFloat(strikeInicial) || 0) : 0,
      quantidadeInicial: parseInt(quantidadeInicial, 10) || 0,
      precoMedioOriginal: parseFloat(precoMedioOriginal) || 0,
      dataAbertura,
      vencimentoAtual,
      status,
      grupoEstrategia: grupoEstrategia.trim() ? grupoEstrategia.trim() : null,
    };

    if (status === 'encerrada') {
      campos.precoEncerramento = parseFloat(precoEncerramento) || 0;
      campos.dataEncerramento = dataEncerramento || new Date().toISOString().split('T')[0];
    } else {
      campos.precoEncerramento = null;
      campos.dataEncerramento = null;
    }

    onConfirm(campos);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-lg max-w-lg w-full shadow-xl border border-slate-200 dark:border-slate-800 my-auto">
        <div className="flex justify-between items-center p-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Editar Operação</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="p-4 space-y-3.5 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Ativo (Ticker)</label>
                <input 
                  type="text" required value={ativo} onChange={(e) => setAtivo(e.target.value.toUpperCase())}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm uppercase font-semibold font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Tipo de Opção</label>
                <select 
                  value={tipoOpcao} onChange={(e) => setTipoOpcao(e.target.value as 'PUT' | 'CALL')}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                >
                  <option value="PUT">PUT</option>
                  <option value="CALL">CALL</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Direção Inicial</label>
                <select 
                  value={direcaoInicial} onChange={(e) => setDirecaoInicial(e.target.value as 'C' | 'V')}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-semibold text-amber-600 dark:text-amber-500"
                >
                  <option value="V">VENDA (Lançamento)</option>
                  <option value="C">COMPRA (Titular)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Status</label>
                <select 
                  value={status} onChange={(e) => setStatus(e.target.value as 'aberta' | 'encerrada')}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                >
                  <option value="aberta">Aberta</option>
                  <option value="encerrada">Encerrada</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Strike Inicial (R$) (opcional)</label>
                <input 
                  type="number" step="0.01" min="0" placeholder="Opcional" value={strikeInicial} onChange={(e) => setStrikeInicial(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Quantidade Inicial</label>
                <input 
                  type="number" step="1" min="1" required value={quantidadeInicial} onChange={(e) => setQuantidadeInicial(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Preço Médio Inicial (R$)</label>
                <input 
                  type="number" step="0.01" min="0" required value={precoMedioOriginal} onChange={(e) => setPrecoMedioOriginal(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Data de Abertura</label>
                <input 
                  type="date" required value={dataAbertura} onChange={(e) => setDataAbertura(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Vencimento Atual</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={mesVencimentoSelecionado}
                    onChange={(e) => {
                      const encontrado = proximosVencimentos.find(v => v.chaveMes === e.target.value);
                      if (encontrado) {
                        setVencimentoAtual(encontrado.dataISO);
                      }
                    }}
                    aria-label="Selecionar mês de vencimento"
                    className="sm:w-44 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="">Selecionar mês...</option>
                    {proximosVencimentos.map(v => (
                      <option key={v.chaveMes} value={v.chaveMes}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <input 
                    type="date" required value={vencimentoAtual} onChange={(e) => setVencimentoAtual(e.target.value)}
                    className="flex-1 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                  />
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Estratégia / Grupo (opcional)</label>
                <input 
                  type="text" 
                  placeholder="Ex: Trava de Alta PETR4, Straddle BOVA11..." 
                  list="lista-grupos-editar"
                  value={grupoEstrategia} 
                  onChange={(e) => setGrupoEstrategia(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                />
                <datalist id="lista-grupos-editar">
                  {gruposExistentes.map(g => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>
            </div>

            {status === 'encerrada' && (
              <div className="p-3 bg-rose-50/30 dark:bg-rose-950/10 border border-rose-200/50 dark:border-rose-900/20 rounded grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <h4 className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">Informações de Encerramento</h4>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Preço de Encerramento (R$)</label>
                  <input 
                    type="number" step="0.01" min="0" required={status === 'encerrada'} value={precoEncerramento} onChange={(e) => setPrecoEncerramento(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Data de Encerramento</label>
                  <input 
                    type="date" required={status === 'encerrada'} value={dataEncerramento} onChange={(e) => setDataEncerramento(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                  />
                </div>
              </div>
            )}
            
            <p className="text-[10px] text-slate-400 text-center italic pt-1">
              Nota: Ao salvar, todo o prêmio líquido e preços médios serão recalculados automaticamente preservando rolagens e aumentos de posição cadastrados.
            </p>
          </div>

          <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm">Cancelar</button>
            <button type="submit" className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-sm text-xs transition-colors shadow-sm">Salvar Alterações</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: EXCLUIR OPERAÇÃO DEFINITIVAMENTE
// ==========================================
interface ModalExcluirOperacaoProps {
  op: Operacao;
  onClose: () => void;
  onConfirm: () => void;
}

export function ModalExcluirOperacao({ op, onClose, onConfirm }: ModalExcluirOperacaoProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-lg max-w-sm w-full shadow-xl border border-slate-200 dark:border-slate-800">
        <div className="p-5 text-center space-y-4">
          <div className="mx-auto w-12 h-12 bg-rose-100 dark:bg-rose-950/50 rounded-full flex items-center justify-center text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Excluir operação permanentemente?</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Você tem certeza de que deseja deletar a operação de <span className="font-semibold text-slate-800 dark:text-slate-200">{op.ativo}</span>?
            </p>
            <p className="text-[10px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 p-2 rounded border border-rose-200/50 dark:border-rose-900/10">
              Esta ação apagará permanentemente a operação inteira do sistema (não irá para o histórico). Você poderá usar o botão Desfazer se mudar de ideia.
            </p>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
          <button onClick={onClose} className="flex-1 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm">Cancelar</button>
          <button onClick={onConfirm} className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-sm text-xs transition-colors shadow-sm">Excluir</button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// MODAL: EDITAR EVENTO INDIVIDUAL (timeline)
// ==========================================
interface ModalEditarEventoProps {
  op: Operacao;
  evento: EventoOperacao;
  onClose: () => void;
  onConfirm: (novosCampos: Partial<EventoOperacao>) => void;
}

export function ModalEditarEvento({ op, evento, onClose, onConfirm }: ModalEditarEventoProps) {
  const [data, setData] = useState(evento.data);

  // aumento specific fields
  const [quantidade, setQuantidade] = useState(evento.quantidade?.toString() || '');
  const [preco, setPreco] = useState(evento.preco?.toString() || '');

  // rolagem specific fields
  const [novoAtivo, setNovoAtivo] = useState(evento.novoAtivo || '');
  const [strikeAnterior, setStrikeAnterior] = useState(evento.strikeAnterior && evento.strikeAnterior > 0 ? evento.strikeAnterior.toString() : '');
  const [strikeNovo, setStrikeNovo] = useState(evento.strikeNovo && evento.strikeNovo > 0 ? evento.strikeNovo.toString() : '');
  const [quantidadeAnterior, setQuantidadeAnterior] = useState(evento.quantidadeAnterior?.toString() || '');
  const [quantidadeNova, setQuantidadeNova] = useState(evento.quantidadeNova?.toString() || '');
  const [precoRecompra, setPrecoRecompra] = useState(evento.precoRecompra?.toString() || '');
  const [precoVendaNova, setPrecoVendaNova] = useState(evento.precoVendaNova?.toString() || '');
  const [novoVencimento, setNovoVencimento] = useState(evento.novoVencimento || '');

  // abertura specific fields
  const [strike, setStrike] = useState(evento.strike && evento.strike > 0 ? evento.strike.toString() : '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const novosCampos: Partial<EventoOperacao> = {
      data
    };

    if (evento.tipo === 'aumento') {
      novosCampos.quantidade = parseInt(quantidade, 10) || 0;
      novosCampos.preco = parseFloat(preco) || 0;
    } else if (evento.tipo === 'rolagem') {
      novosCampos.novoAtivo = novoAtivo ? novoAtivo.trim().toUpperCase() : undefined;
      novosCampos.strikeAnterior = parseFloat(strikeAnterior) || 0;
      novosCampos.strikeNovo = parseFloat(strikeNovo) || 0;
      novosCampos.quantidadeAnterior = parseInt(quantidadeAnterior, 10) || 0;
      novosCampos.quantidadeNova = parseInt(quantidadeNova, 10) || 0;
      novosCampos.precoRecompra = parseFloat(precoRecompra) || 0;
      novosCampos.precoVendaNova = parseFloat(precoVendaNova) || 0;
      novosCampos.novoVencimento = novoVencimento;
    } else if (evento.tipo === 'abertura') {
      novosCampos.quantidade = parseInt(quantidade, 10) || 0;
      novosCampos.preco = parseFloat(preco) || 0;
      novosCampos.strike = parseFloat(strike) || 0;
    }

    onConfirm(novosCampos);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-lg max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800">
        <div className="flex justify-between items-center p-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 uppercase text-xs tracking-wider">
            Editar Evento: {evento.tipo === 'abertura' ? 'Abertura' : evento.tipo === 'rolagem' ? 'Rolagem' : 'Aumento de Posição'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Data do Evento</label>
              <input 
                type="date" required value={data} onChange={(e) => setData(e.target.value)}
                className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
              />
            </div>

            {evento.tipo === 'aumento' && (
              <>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Quantidade Adicionada</label>
                  <input 
                    type="number" step="1" min="1" required value={quantidade} onChange={(e) => setQuantidade(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Preço Unitário (R$)</label>
                  <input 
                    type="number" step="0.01" min="0" required value={preco} onChange={(e) => setPreco(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
              </>
            )}

            {evento.tipo === 'abertura' && (
              <>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Quantidade Inicial</label>
                  <input 
                    type="number" step="1" min="1" required value={quantidade} onChange={(e) => setQuantidade(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Preço Unitário Inicial (R$)</label>
                  <input 
                    type="number" step="0.01" min="0" required value={preco} onChange={(e) => setPreco(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Strike Inicial (R$) (opcional)</label>
                  <input 
                    type="number" step="0.01" min="0" placeholder="Opcional" value={strike} onChange={(e) => setStrike(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
              </>
            )}

            {evento.tipo === 'rolagem' && (
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded border border-slate-200 dark:border-slate-700">
                <div className="col-span-2">
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Novo Nome da Opção (Ticker)</label>
                  <input 
                    type="text" value={novoAtivo} onChange={(e) => setNovoAtivo(e.target.value.toUpperCase())}
                    placeholder="Ex: PETRO305"
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-semibold uppercase"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Qtd Anterior</label>
                  <input 
                    type="number" step="1" required value={quantidadeAnterior} onChange={(e) => setQuantidadeAnterior(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Qtd Nova</label>
                  <input 
                    type="number" step="1" required value={quantidadeNova} onChange={(e) => setQuantidadeNova(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Strike Anterior (R$) (opcional)</label>
                  <input 
                    type="number" step="0.01" placeholder="Opcional" value={strikeAnterior} onChange={(e) => setStrikeAnterior(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Strike Novo (R$) (opcional)</label>
                  <input 
                    type="number" step="0.01" placeholder="Opcional" value={strikeNovo} onChange={(e) => setStrikeNovo(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Preço Recompra (R$)</label>
                  <input 
                    type="number" step="0.01" required value={precoRecompra} onChange={(e) => setPrecoRecompra(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Preço Venda Nova (R$)</label>
                  <input 
                    type="number" step="0.01" required value={precoVendaNova} onChange={(e) => setPrecoVendaNova(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Novo Vencimento</label>
                  <input 
                    type="date" required value={novoVencimento} onChange={(e) => setNovoVencimento(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-sm"
                  />
                </div>
              </div>
            )}
            
            <p className="text-[10px] text-slate-400 text-center italic pt-1">
              Nota: Alterar esses valores recalcula a operação inteira.
            </p>
          </div>

          <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm">Cancelar</button>
            <button type="submit" className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-sm text-xs transition-colors shadow-sm">Salvar Alterações</button>
          </div>
        </form>
      </div>
    </div>
  );
}
