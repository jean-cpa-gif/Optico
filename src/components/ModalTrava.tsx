import React, { useState, useMemo } from 'react';
import { X, Shield, ShieldCheck, Pencil, Trash2, Plus, AlertTriangle } from 'lucide-react';
import { Operacao, Trava } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  calcularCustoBrutoTrava,
  calcularCustoLiquidoTrava,
  calcularResumoTravas,
  getDataEfetivaTrava,
  getHojeLocalISO,
} from '@/lib/travas';
import { NovaTravaInput, EditarTravaInput } from '@/store/OperationsContext';
import { ModalConfirmarExclusao } from './ModalConfirmarExclusao';

interface ModalTravaProps {
  op: Operacao;
  onClose: () => void;
  onAdicionar: (dados: NovaTravaInput) => void;
  onEditar: (travaId: string, dados: EditarTravaInput) => void;
  onExcluir: (travaId: string) => void;
}

export function ModalTrava({ op, onClose, onAdicionar, onEditar, onExcluir }: ModalTravaProps) {
  const travas = Array.isArray(op.travas) ? op.travas : [];
  const hoje = getHojeLocalISO();

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [custoUnitario, setCustoUnitario] = useState('');
  const [quantidade, setQuantidade] = useState(op.quantidadeAtual.toString());
  const [strike, setStrike] = useState('');
  const [dataLimite, setDataLimite] = useState('');
  const [valorRecebido, setValorRecebido] = useState('0');
  const [erro, setErro] = useState<string | null>(null);

  const [travaParaExcluir, setTravaParaExcluir] = useState<Trava | null>(null);

  const resumo = useMemo(() => calcularResumoTravas(op, hoje), [op, hoje]);

  const parsedCusto = parseFloat(custoUnitario.replace(',', '.'));
  const parsedQtd = parseInt(quantidade, 10);
  const parsedRecebido = parseFloat(valorRecebido.replace(',', '.'));
  const custoUnitarioValido = !isNaN(parsedCusto) && parsedCusto >= 0 ? parsedCusto : 0;
  const qtdValida = !isNaN(parsedQtd) && parsedQtd > 0 ? parsedQtd : 0;
  const valorRecebidoValido = !isNaN(parsedRecebido) && parsedRecebido >= 0 ? parsedRecebido : 0;

  const custoTotalPreview = custoUnitarioValido * qtdValida;
  const custoLiquidoPreview = custoTotalPreview - (editandoId ? valorRecebidoValido : 0);

  const resetForm = () => {
    setEditandoId(null);
    setCustoUnitario('');
    setQuantidade(op.quantidadeAtual.toString());
    setStrike('');
    setDataLimite('');
    setValorRecebido('0');
    setErro(null);
  };

  const iniciarEdicao = (trava: Trava) => {
    setEditandoId(trava.id);
    setCustoUnitario(trava.custoUnitario.toString());
    setQuantidade(trava.quantidade.toString());
    setStrike(trava.strike !== null && trava.strike !== undefined ? trava.strike.toString() : '');
    setDataLimite(trava.dataLimite || '');
    setValorRecebido((trava.valorRecebido || 0).toString());
    setErro(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (custoUnitario.trim() === '' || isNaN(parsedCusto) || parsedCusto < 0) {
      setErro('Informe um custo por unidade válido (maior ou igual a zero).');
      return;
    }

    if (isNaN(parsedQtd) || parsedQtd <= 0) {
      setErro('Informe uma quantidade válida maior que zero.');
      return;
    }

    let parsedStrike: number | null = null;
    if (strike.trim() !== '') {
      const s = parseFloat(strike.replace(',', '.'));
      if (isNaN(s) || s <= 0) {
        setErro('O strike da trava deve ser um número positivo ou ficar em branco.');
        return;
      }
      parsedStrike = s;
    }

    if (editandoId) {
      if (valorRecebido.trim() !== '' && (isNaN(parsedRecebido) || parsedRecebido < 0)) {
        setErro('O valor recebido na venda da trava deve ser zero ou maior.');
        return;
      }

      onEditar(editandoId, {
        custoUnitario: parsedCusto,
        quantidade: parsedQtd,
        strike: parsedStrike,
        dataLimite: dataLimite.trim() !== '' ? dataLimite : null,
        valorRecebido: valorRecebidoValido,
      });
    } else {
      onAdicionar({
        custoUnitario: parsedCusto,
        quantidade: parsedQtd,
        strike: parsedStrike,
        dataLimite: dataLimite.trim() !== '' ? dataLimite : null,
      });
    }

    resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-lg max-w-lg w-full shadow-xl border border-slate-200 dark:border-slate-800 my-auto overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className={`p-1.5 rounded-md ${travas.length > 0 ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
              {travas.length > 0 ? <ShieldCheck className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Trava</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{op.ativo}</span>
                {' '}• {op.tipoOpcao} vendida • {op.quantidadeAtual.toLocaleString('pt-BR')} un
                {op.strikeAtual > 0 ? ` • Strike ${formatCurrency(op.strikeAtual)}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Formulário Adicionar / Editar Trava */}
          <form onSubmit={handleSubmit} className="space-y-3 p-3.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {editandoId ? 'Editar trava' : 'Nova trava'}
              </span>
              {editandoId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            {erro && (
              <div className="p-2.5 rounded bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{erro}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Custo por unidade (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="Ex: 0.08"
                  value={custoUnitario}
                  onChange={(e) => setCustoUnitario(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Quantidade *
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Strike da trava (opcional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 3.50"
                  value={strike}
                  onChange={(e) => setStrike(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Data limite (opcional)
                </label>
                <input
                  type="date"
                  value={dataLimite}
                  onChange={(e) => setDataLimite(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {editandoId && (
                <div className="col-span-2">
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Valor recebido na venda da trava (total em R$, opcional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={valorRecebido}
                    onChange={(e) => setValorRecebido(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Preencha caso a trava tenha sido vendida antes do vencimento.
                  </p>
                </div>
              )}
            </div>

            {/* Custo total em tempo real */}
            <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Custo total da trava:</span>
                {editandoId && valorRecebidoValido > 0 && (
                  <span className="block text-[10px] text-slate-400">
                    Custo líquido (após {formatCurrency(valorRecebidoValido)} recebido):
                  </span>
                )}
              </div>
              <div className="text-right font-mono font-bold">
                <span className="text-rose-600 dark:text-rose-400 text-sm">
                  {formatCurrency(custoTotalPreview)}
                </span>
                {editandoId && valorRecebidoValido > 0 && (
                  <span className="block text-xs text-slate-700 dark:text-slate-200">
                    {formatCurrency(custoLiquidoPreview)}
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider transition-colors shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {editandoId ? (
                <>
                  <Pencil className="w-3.5 h-3.5" />
                  Salvar Alterações
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Trava
                </>
              )}
            </button>
          </form>

          {/* Lista de travas já cadastradas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Travas cadastradas ({travas.length})
              </h4>
              {travas.length > 0 && (
                <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400">
                  Custo líq. total: {formatCurrency(resumo.custoLiquidoTotal)}
                </span>
              )}
            </div>

            {travas.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-md">
                Nenhuma trava cadastrada nesta operação.
              </p>
            ) : (
              <div className="space-y-2">
                {travas.map((t) => {
                  const custoBruto = calcularCustoBrutoTrava(t);
                  const custoLiq = calcularCustoLiquidoTrava(t);
                  const dataEfetiva = getDataEfetivaTrava(t, op.vencimentoAtual);
                  const vencida = !!dataEfetiva && dataEfetiva < hoje;
                  const venceAntes = !vencida && !!dataEfetiva && !!op.vencimentoAtual && dataEfetiva < op.vencimentoAtual;
                  const estaEditando = editandoId === t.id;

                  return (
                    <div
                      key={t.id}
                      className={`p-3 rounded-md border text-xs transition-colors ${
                        estaEditando
                          ? 'border-teal-400 dark:border-teal-600 bg-teal-50/40 dark:bg-teal-950/20'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                              {t.quantidade.toLocaleString('pt-BR')}x @ {formatCurrency(t.custoUnitario)}
                            </span>
                            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                              ({formatCurrency(custoBruto)})
                            </span>
                            {t.strike !== null && t.strike !== undefined && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                Strike {formatCurrency(t.strike)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              {t.dataLimite
                                ? `Limite: ${formatDate(t.dataLimite)}`
                                : `Ref. venc.: ${formatDate(t.vencimentoReferencia)}`}
                            </span>
                            {t.valorRecebido > 0 && (
                              <span className="text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                                Venda: {formatCurrency(t.valorRecebido)} • Líq.: {formatCurrency(custoLiq)}
                              </span>
                            )}
                            {vencida && (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                Trava vencida
                              </span>
                            )}
                            {venceAntes && (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                Vence antes da operação
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => iniciarEdicao(t)}
                            title="Editar trava"
                            className="p-1.5 rounded text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTravaParaExcluir(t)}
                            title="Excluir trava"
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {travas.length > 0 && op.direcaoInicial === 'V' && (
            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Prêmio líquido acumulado</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{formatCurrency(op.premioLiquidoAcumulado)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Custo líquido das travas</span>
                <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">-{formatCurrency(resumo.custoLiquidoTotal)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Prêmio após trava</span>
                <span className={`font-mono font-bold ${resumo.premioAposTrava >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {formatCurrency(resumo.premioAposTrava)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Breakeven com trava</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{formatCurrency(resumo.breakevenComTrava)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-800/30">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-sm transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>

      {/* Confirmação de exclusão */}
      <ModalConfirmarExclusao
        isOpen={!!travaParaExcluir}
        titulo="Excluir Trava"
        descricao={
          travaParaExcluir ? (
            <>
              Tem certeza que deseja excluir a trava de{' '}
              <strong>{travaParaExcluir.quantidade.toLocaleString('pt-BR')}x</strong> a{' '}
              <strong>{formatCurrency(travaParaExcluir.custoUnitario)}</strong>{' '}
              (custo líq. {formatCurrency(calcularCustoLiquidoTrava(travaParaExcluir))})?
            </>
          ) : null
        }
        textoBotaoConfirmar="Excluir Trava"
        onClose={() => setTravaParaExcluir(null)}
        onConfirm={() => {
          if (travaParaExcluir) {
            if (editandoId === travaParaExcluir.id) {
              resetForm();
            }
            onExcluir(travaParaExcluir.id);
          }
        }}
      />
    </div>
  );
}
