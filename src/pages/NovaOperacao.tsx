import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOperations } from '@/store/OperationsContext';
import { obterProximos12Vencimentos } from '@/lib/vencimentos';

export default function NovaOperacao() {
  const { operacoes, addOperacao } = useOperations();
  const navigate = useNavigate();

  const gruposCadastrados = Array.from(new Set(operacoes.map(op => op.grupoEstrategia).filter(Boolean) as string[])).sort();
  const proximosVencimentos = useMemo(() => obterProximos12Vencimentos(), []);

  const [direcaoInicial, setDirecaoInicial] = useState<'C' | 'V'>('V');
  const [ativo, setAtivo] = useState('');
  const [tipoOpcao, setTipoOpcao] = useState<'PUT' | 'CALL'>('PUT');
  const [strikeInicial, setStrikeInicial] = useState('');
  const [quantidadeInicial, setQuantidadeInicial] = useState('');
  const [precoMedioOriginal, setPrecoMedioOriginal] = useState('');
  const [dataAbertura, setDataAbertura] = useState(new Date().toISOString().split('T')[0]);
  const [vencimentoAtual, setVencimentoAtual] = useState(() => proximosVencimentos[0]?.dataISO || '');
  const [grupoEstrategia, setGrupoEstrategia] = useState('');

  const mesSelecionado = proximosVencimentos.find(v => v.dataISO === vencimentoAtual)?.chaveMes || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ativo || !quantidadeInicial || !precoMedioOriginal || !dataAbertura || !vencimentoAtual) return;

    addOperacao({
      ativo: ativo.trim().toUpperCase(),
      tipoOpcao,
      direcaoInicial,
      strikeInicial: strikeInicial.trim() ? (parseFloat(strikeInicial) || 0) : 0,
      quantidadeInicial: parseInt(quantidadeInicial, 10),
      precoMedioOriginal: parseFloat(precoMedioOriginal),
      dataAbertura,
      vencimentoAtual,
      grupoEstrategia: grupoEstrategia.trim() ? grupoEstrategia.trim() : null
    });

    navigate('/abertas');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold">Nova Operação</h2>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-800 p-4 rounded-md card-shadow border border-slate-200 dark:border-slate-700 space-y-4">
        
        {/* Direção */}
        <div>
          <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Direção Inicial</label>
          <div className="flex rounded shadow-sm">
            <button
              type="button"
              onClick={() => setDirecaoInicial('V')}
              className={`flex-1 py-1.5 text-[10px] uppercase tracking-wider font-bold rounded-l-sm border ${direcaoInicial === 'V' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600'}`}
            >
              Venda (Lançamento)
            </button>
            <button
              type="button"
              onClick={() => setDirecaoInicial('C')}
              className={`flex-1 py-1.5 text-[10px] uppercase tracking-wider font-bold rounded-r-sm border-y border-r ${direcaoInicial === 'C' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600'}`}
            >
              Compra (Titular)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Ativo (Ticker da Opção)</label>
            <input
              type="text"
              required
              placeholder="Ex: PETR4, VALE3 ou BEEFN120"
              value={ativo}
              onChange={(e) => setAtivo(e.target.value.toUpperCase())}
              className="w-full rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase font-mono"
            />
          </div>

          <div>
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Tipo de Opção</label>
            <select
              value={tipoOpcao}
              onChange={(e) => setTipoOpcao(e.target.value as 'PUT' | 'CALL')}
              className="w-full rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="PUT">PUT (Venda)</option>
              <option value="CALL">CALL (Compra)</option>
            </select>
          </div>

          <div>
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Strike (R$) (opcional)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Opcional"
              value={strikeInicial}
              onChange={(e) => setStrikeInicial(e.target.value)}
              className="w-full rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Quantidade</label>
            <input
              type="number"
              step="1"
              min="1"
              required
              value={quantidadeInicial}
              onChange={(e) => setQuantidadeInicial(e.target.value)}
              className="w-full rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Preço (R$ por unidade)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={precoMedioOriginal}
              onChange={(e) => setPrecoMedioOriginal(e.target.value)}
              className="w-full rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Data de Abertura</label>
            <input
              type="date"
              required
              value={dataAbertura}
              onChange={(e) => setDataAbertura(e.target.value)}
              className="w-full rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Vencimento</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={mesSelecionado}
                onChange={(e) => {
                  const encontrado = proximosVencimentos.find(v => v.chaveMes === e.target.value);
                  if (encontrado) {
                    setVencimentoAtual(encontrado.dataISO);
                  }
                }}
                aria-label="Selecionar mês de vencimento"
                className="sm:w-48 rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">Selecionar mês...</option>
                {proximosVencimentos.map(v => (
                  <option key={v.chaveMes} value={v.chaveMes}>
                    {v.label}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={vencimentoAtual}
                onChange={(e) => setVencimentoAtual(e.target.value)}
                className="flex-1 rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Estratégia / Grupo (opcional)</label>
            <input
              type="text"
              placeholder="Ex: Trava de Alta PETR4, Straddle BOVA11, Iron Condor..."
              list="lista-grupos-nova"
              value={grupoEstrategia}
              onChange={(e) => setGrupoEstrategia(e.target.value)}
              className="w-full rounded-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <datalist id="lista-grupos-nova">
              {gruposCadastrados.map(g => (
                <option key={g} value={g} />
              ))}
            </datalist>
            <p className="text-[10px] text-slate-400 mt-1">
              Dica: Você pode agrupar operações como pernas de uma mesma estratégia para acompanhar o resultado conjunto.
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white text-[10px] uppercase tracking-wider font-bold py-2 px-4 rounded-sm shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Salvar Operação
          </button>
        </div>
      </form>
    </div>
  );
}
