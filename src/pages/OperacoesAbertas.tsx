import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useOperations } from '@/store/OperationsContext';
import { useDividas } from '@/store/DividasContext';
import { formatCurrency, formatDate } from '@/lib/utils';
import { calcularResumoTravas, calcularCustoBrutoTrava, calcularCustoLiquidoTravas } from '@/lib/travas';
import { carregarVencimentosEditados, obterProximos12Vencimentos, obterVencimentoMesSeguinte } from '@/lib/vencimentos';
import { differenceInDays } from 'date-fns';
import { Operacao, EventoOperacao, Divida } from '@/types';
import { X, ChevronDown, ChevronUp, Pencil, Trash2, Clock, Plus, AlertTriangle, SlidersHorizontal, Search, Scissors, Link2, Layers, Shield, ShieldCheck } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import VencimentoAlerta from '@/components/VencimentoAlerta';
import { 
  ModalAumentarPosicao, 
  ModalDividirOperacao,
  ModalEditarOperacao, 
  ModalExcluirOperacao, 
  ModalEditarEvento 
} from '@/components/Modals';
import { ModalVincularDivida } from '@/components/ModalVincularDivida';
import { ModalAgruparEstrategia } from '@/components/ModalAgruparEstrategia';
import { ModalTrava } from '@/components/ModalTrava';
import { ResumoConjuntoEstrategia } from '@/components/ResumoConjuntoEstrategia';

export default function OperacoesAbertas() {
  const { operacoes, rolarOperacao, encerrarOperacao, aumentarPosicao, dividirOperacao, editarOperacao, excluirOperacao, editarEvento, excluirEvento, adicionarTrava, editarTrava, excluirTrava, atribuirGrupoEstrategia } = useOperations();
  const { dividas, encerrarOperacaoComVinculo } = useDividas();
  const abertas = operacoes.filter(op => op.status === 'aberta');
  const dividasAtivas = dividas.filter(d => d.status === 'aberta');
  const location = useLocation();

  const [direcao, setDirecao] = useState<'todas' | 'V' | 'C'>('todas');
  const [tipoOpcao, setTipoOpcao] = useState<'todas' | 'PUT' | 'CALL'>('todas');
  const [filtroEstrategia, setFiltroEstrategia] = useState<string>(location.state?.estrategia || 'todas');
  const [busca, setBusca] = useState('');
  const [showSugestoes, setShowSugestoes] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Sync if location state has a strategy passed
  useEffect(() => {
    if (location.state?.estrategia) {
      setFiltroEstrategia(location.state.estrategia);
    }
  }, [location.state?.estrategia]);

  const [ordenacao, setOrdenacao] = useState<'proximos' | 'distantes'>(() => {
    if (location.state?.sortByExpiry) {
      return 'proximos';
    }
    return 'proximos';
  });
  const [showFilters, setShowFilters] = useState(() => {
    if (location.state?.sortByExpiry || location.state?.estrategia) {
      return true;
    }
    return false;
  });

  const [encerrarModal, setEncerrarModal] = useState<{ op: Operacao | null; open: boolean }>({ op: null, open: false });
  const [vincularModal, setVincularModal] = useState<{
    op: Operacao | null;
    open: boolean;
    dataEncerramento: string;
    precoEncerramento: number;
    resultadoProjetado: number;
    valoresRecebidosTravas?: Record<string, number>;
  }>({
    op: null,
    open: false,
    dataEncerramento: '',
    precoEncerramento: 0,
    resultadoProjetado: 0
  });
  const [rolarModal, setRolarModal] = useState<{ op: Operacao | null; open: boolean }>({ op: null, open: false });
  const [aumentarModal, setAumentarModal] = useState<{ op: Operacao | null; open: boolean }>({ op: null, open: false });
  const [dividirModal, setDividirModal] = useState<{ op: Operacao | null; open: boolean }>({ op: null, open: false });
  const [editarModal, setEditarModal] = useState<{ op: Operacao | null; open: boolean }>({ op: null, open: false });
  const [excluirModal, setExcluirModal] = useState<{ op: Operacao | null; open: boolean }>({ op: null, open: false });
  const [editarEventoModal, setEditarEventoModal] = useState<{ op: Operacao | null; evento: EventoOperacao | null; open: boolean }>({ op: null, evento: null, open: false });
  const [agruparModal, setAgruparModal] = useState<{ op: Operacao | null; open: boolean }>({ op: null, open: false });
  const [travaModalOpId, setTravaModalOpId] = useState<string | null>(null);
  const travaModalOp = travaModalOpId ? operacoes.find(o => o.id === travaModalOpId) || null : null;

  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSugestoes(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const todasOpcoesCadastradas = Array.from(new Set(operacoes.map(op => op.ativo))).sort() as string[];
  const gruposCadastrados = Array.from(new Set(operacoes.map(op => op.grupoEstrategia).filter(Boolean) as string[])).sort();

  const sugestoesFiltradas = todasOpcoesCadastradas.filter((ativo: string) => {
    if (!busca) return true;
    return ativo.toLowerCase().includes(busca.toLowerCase()) && 
           ativo.toLowerCase() !== busca.toLowerCase();
  }).slice(0, 6);

  // Strategy operations helper for filtered view
  const isEstrategiaEspecifica = filtroEstrategia !== 'todas' && filtroEstrategia !== 'sem_grupo';
  const pernasDaEstrategia = isEstrategiaEspecifica 
    ? operacoes.filter(op => op.grupoEstrategia === filtroEstrategia)
    : [];
  const pernasEncerradasDaEstrategia = pernasDaEstrategia.filter(op => op.status === 'encerrada');

  // Filter and sort the open operations in real-time
  const filteredAndSorted = abertas.filter(op => {
    const matchDirecao = direcao === 'todas' || op.direcaoInicial === direcao;
    const matchTipo = tipoOpcao === 'todas' || op.tipoOpcao === tipoOpcao;
    const matchBusca = !busca || op.ativo.toLowerCase().includes(busca.toLowerCase());
    const matchEstrategia = 
      filtroEstrategia === 'todas' 
        ? true 
        : filtroEstrategia === 'sem_grupo' 
          ? !op.grupoEstrategia 
          : op.grupoEstrategia === filtroEstrategia;

    return matchDirecao && matchTipo && matchBusca && matchEstrategia;
  }).sort((a, b) => {
    const tA = new Date(a.vencimentoAtual).getTime();
    const tB = new Date(b.vencimentoAtual).getTime();
    if (ordenacao === 'proximos') {
      return tA - tB;
    } else {
      return tB - tA;
    }
  });

  // Calculate total award for currently visible operations
  const totalPremioVisivel = filteredAndSorted.reduce((acc, op) => acc + op.premioLiquidoAcumulado, 0);
  const activeFiltersCount = (direcao !== 'todas' ? 1 : 0) + (tipoOpcao !== 'todas' ? 1 : 0) + (ordenacao !== 'proximos' ? 1 : 0) + (busca ? 1 : 0) + (filtroEstrategia !== 'todas' ? 1 : 0);

  return (
    <div id="operacoes-abertas-container" className="space-y-6">
      {/* NEAR-EXPIRY WARNING ALERTER */}
      <VencimentoAlerta 
        onBannerClick={() => {
          setOrdenacao('proximos');
          setShowFilters(true);
        }} 
      />

      {/* HEADER SECTION with dynamic sum badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-bold">Operações Abertas</h2>
          <span 
            id="open-operations-sum-pill"
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold shadow-sm border ${
              totalPremioVisivel >= 0 
                ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border-emerald-200/50 dark:border-emerald-900/10' 
                : 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border-rose-200/50 dark:border-rose-900/10'
            }`}
          >
            {formatCurrency(totalPremioVisivel)} em aberto
          </span>
        </div>
      </div>

      {/* FILTER CONTROLLER BAR */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <button 
              id="filter-toggle-button"
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer shrink-0 ${
                showFilters || activeFiltersCount > 0
                  ? 'bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-950/30 dark:border-blue-900/30 dark:text-blue-400'
                  : 'bg-white border-slate-200 dark:bg-slate-800 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filtros
              {activeFiltersCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-blue-600 text-white dark:bg-blue-500">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {/* Caixa de pesquisa de ativo/opção com sugestões */}
            <div ref={searchRef} className="relative w-44 sm:w-56 shrink-0">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  id="search-ativo-input"
                  type="text"
                  placeholder="Buscar ativo/opção..."
                  value={busca}
                  onChange={(e) => {
                    setBusca(e.target.value);
                    setShowSugestoes(true);
                  }}
                  onFocus={() => setShowSugestoes(true)}
                  className="w-full pl-8 pr-7 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                />
                {busca && (
                  <button
                    id="clear-search-button"
                    onClick={() => {
                      setBusca('');
                      setShowSugestoes(false);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Sugestões Dropdown */}
              {showSugestoes && sugestoesFiltradas.length > 0 && (
                <div 
                  id="search-suggestions-dropdown"
                  className="absolute z-50 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-lg py-1 animate-fade-in"
                >
                  <div className="px-2.5 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-700/50 mb-1">
                    Sugestões
                  </div>
                  {sugestoesFiltradas.map((sugestao) => (
                    <button
                      key={sugestao}
                      onClick={() => {
                        setBusca(sugestao);
                        setShowSugestoes(false);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                    >
                      {sugestao}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeFiltersCount > 0 && (
              <button
                id="clear-filters-button"
                onClick={() => {
                  setDirecao('todas');
                  setTipoOpcao('todas');
                  setFiltroEstrategia('todas');
                  setOrdenacao('proximos');
                  setBusca('');
                }}
                className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer px-2 py-1 shrink-0"
              >
                Limpar filtros
              </button>
            )}
          </div>

          {/* Discreet chips displaying active states if panel is collapsed */}
          {!showFilters && activeFiltersCount > 0 && (
            <div className="flex gap-1.5 flex-wrap">
              {filtroEstrategia !== 'todas' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium border border-indigo-200/60 dark:border-indigo-800/60 flex items-center gap-1">
                  <Layers className="w-2.5 h-2.5 text-indigo-500" />
                  Estratégia: {filtroEstrategia === 'sem_grupo' ? 'Sem grupo' : filtroEstrategia}
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setFiltroEstrategia('todas');
                    }} 
                    className="hover:text-rose-500 font-bold ml-1 cursor-pointer text-[9px]"
                  >
                    ×
                  </button>
                </span>
              )}
              {direcao !== 'todas' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium border border-slate-200/50 dark:border-slate-700/50">
                  Direção: {direcao === 'V' ? 'Vendidas' : 'Compradas'}
                </span>
              )}
              {tipoOpcao !== 'todas' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium border border-slate-200/50 dark:border-slate-700/50">
                  Opção: {tipoOpcao}
                </span>
              )}
              {busca && (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium border border-slate-200/50 dark:border-slate-700/50 flex items-center gap-1">
                  Ativo: {busca}
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setBusca('');
                    }} 
                    className="hover:text-rose-500 font-bold ml-1 cursor-pointer text-[9px]"
                  >
                    ×
                  </button>
                </span>
              )}
              {ordenacao !== 'proximos' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium border border-slate-200/50 dark:border-slate-700/50">
                  Mais distantes primeiro
                </span>
              )}
            </div>
          )}
        </div>

        {/* Expandable Filter Details panel */}
        {showFilters && (
          <div className="p-4 bg-slate-50/50 dark:bg-slate-900/20 rounded-lg border border-slate-200/60 dark:border-slate-800/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in">
            {/* Estratégia Filter */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Estratégia</label>
              <select
                value={filtroEstrategia}
                onChange={(e) => setFiltroEstrategia(e.target.value)}
                className="w-full text-xs font-semibold rounded border border-slate-200 bg-white px-3 py-1.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="todas">Todas as estratégias</option>
                <option value="sem_grupo">Sem grupo</option>
                {gruposCadastrados.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            {/* Direção Filter */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Direção</label>
              <div className="flex gap-1">
                {(['todas', 'V', 'C'] as const).map((dir) => (
                  <button
                    key={dir}
                    onClick={() => setDirecao(dir)}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                      direcao === dir
                        ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-700'
                    }`}
                  >
                    {dir === 'todas' ? 'Todas' : dir === 'V' ? 'Vendidas' : 'Compradas'}
                  </button>
                ))}
              </div>
            </div>

            {/* Tipo Filter */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tipo de Opção</label>
              <div className="flex gap-1">
                {(['todas', 'PUT', 'CALL'] as const).map((tipo) => (
                  <button
                    key={tipo}
                    onClick={() => setTipoOpcao(tipo)}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                      tipoOpcao === tipo
                        ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tipo === 'todas' ? 'Todas' : tipo}
                  </button>
                ))}
              </div>
            </div>

            {/* Ordenação Filter */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Vencimento</label>
              <select
                value={ordenacao}
                onChange={(e) => setOrdenacao(e.target.value as 'proximos' | 'distantes')}
                className="w-full text-xs font-semibold rounded border border-slate-200 bg-white px-3 py-1.5 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="proximos">Mais próximos primeiro (padrão)</option>
                <option value="distantes">Mais distantes primeiro</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Resumo Conjunto da Estratégia (quando filtrado por uma estratégia específica) */}
      {isEstrategiaEspecifica && (
        <ResumoConjuntoEstrategia
          nomeEstrategia={filtroEstrategia}
          pernas={pernasDaEstrategia}
          onLimparFiltro={() => setFiltroEstrategia('todas')}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredAndSorted.map(op => (
          <OperacaoCard 
            key={op.id} 
            op={op} 
            onEncerrar={() => setEncerrarModal({ op, open: true })}
            onDividir={() => setDividirModal({ op, open: true })}
            onRolar={() => setRolarModal({ op, open: true })}
            onAumentar={() => setAumentarModal({ op, open: true })}
            onEditar={() => setEditarModal({ op, open: true })}
            onExcluir={() => setExcluirModal({ op, open: true })}
            onAgrupar={() => setAgruparModal({ op, open: true })}
            onTrava={() => setTravaModalOpId(op.id)}
            onFiltrarEstrategia={(grupo) => setFiltroEstrategia(grupo)}
            onEditEvent={(evt) => setEditarEventoModal({ op, evento: evt, open: true })}
            onDeleteEvent={(evtId) => excluirEvento(op.id, evtId)}
            isExpanded={expandedId === op.id}
            onToggleExpand={() => setExpandedId(expandedId === op.id ? null : op.id)}
          />
        ))}
        {filteredAndSorted.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900/20">
            {abertas.length === 0 
              ? 'Nenhuma operação aberta no momento.' 
              : isEstrategiaEspecifica
                ? `Nenhuma perna aberta encontrada para a estratégia "${filtroEstrategia}". (Veja as pernas encerradas abaixo)`
                : 'Nenhuma operação aberta corresponde aos filtros selecionados.'}
          </div>
        )}
      </div>

      {/* Se estiver filtrando uma estratégia específica e houver pernas encerradas nela, exibi-las aqui para visão completa de todas as pernas */}
      {isEstrategiaEspecifica && pernasEncerradasDaEstrategia.length > 0 && (
        <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Pernas Encerradas desta Estratégia
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  {pernasEncerradasDaEstrategia.length}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pernas já finalizadas que compõem a estratégia "{filtroEstrategia}"
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {pernasEncerradasDaEstrategia.map(op => (
              <OperacaoEncerradaCard
                key={op.id}
                op={op}
                dividas={dividas}
                onEditar={() => setEditarModal({ op, open: true })}
                onExcluir={() => setExcluirModal({ op, open: true })}
                onAgrupar={() => setAgruparModal({ op, open: true })}
                onTrava={() => setTravaModalOpId(op.id)}
                onFiltrarEstrategia={(g) => setFiltroEstrategia(g)}
              />
            ))}
          </div>
        </div>
      )}

      {/* MODALS */}
      {encerrarModal.open && encerrarModal.op && (
        <ModalEncerrar 
          op={encerrarModal.op} 
          onClose={() => setEncerrarModal({ op: null, open: false })}
          onConfirm={(preco, data, valoresRecebidosTravas) => {
            encerrarOperacao(encerrarModal.op!.id, preco, data, undefined, valoresRecebidosTravas);
            setEncerrarModal({ op: null, open: false });
          }}
          onVincularDivida={(preco, data, resProj, valoresRecebidosTravas) => {
            const opAlvo = encerrarModal.op;
            setEncerrarModal({ op: null, open: false });
            setVincularModal({
              op: opAlvo,
              open: true,
              dataEncerramento: data,
              precoEncerramento: preco,
              resultadoProjetado: resProj,
              valoresRecebidosTravas
            });
          }}
        />
      )}

      {vincularModal.open && vincularModal.op && (
        <ModalVincularDivida
          isOpen={vincularModal.open}
          op={vincularModal.op}
          dataEncerramento={vincularModal.dataEncerramento}
          precoEncerramento={vincularModal.precoEncerramento}
          resultadoProjetado={vincularModal.resultadoProjetado}
          dividasAtivas={dividasAtivas}
          onClose={() => setVincularModal({ op: null, open: false, dataEncerramento: '', precoEncerramento: 0, resultadoProjetado: 0 })}
          onConfirm={({ precoEncerramento, dataEncerramento, tipoVinculo, dividaId, valorVinculado, novaDivida }) => {
            encerrarOperacaoComVinculo({
              opId: vincularModal.op!.id,
              precoEncerramento,
              dataEncerramento,
              tipoVinculo,
              dividaId,
              valorVinculado,
              novaDivida,
              resultadoProjetado: vincularModal.resultadoProjetado,
              ativo: vincularModal.op!.ativo,
              valoresRecebidosTravas: vincularModal.valoresRecebidosTravas
            });

            setVincularModal({ op: null, open: false, dataEncerramento: '', precoEncerramento: 0, resultadoProjetado: 0 });
          }}
        />
      )}

      {dividirModal.open && dividirModal.op && (
        <ModalDividirOperacao 
          op={dividirModal.op}
          onClose={() => setDividirModal({ op: null, open: false })}
          onConfirm={(quantidadeSeparada) => {
            dividirOperacao(dividirModal.op!.id, quantidadeSeparada);
            setDividirModal({ op: null, open: false });
          }}
        />
      )}

      {rolarModal.open && rolarModal.op && (
        <ModalRolar 
          op={rolarModal.op} 
          onClose={() => setRolarModal({ op: null, open: false })}
          onConfirm={(dados) => {
            rolarOperacao(rolarModal.op!.id, dados);
            setRolarModal({ op: null, open: false });
          }}
        />
      )}

      {aumentarModal.open && aumentarModal.op && (
        <ModalAumentarPosicao 
          op={aumentarModal.op}
          onClose={() => setAumentarModal({ op: null, open: false })}
          onConfirm={(quantidade, preco, data) => {
            aumentarPosicao(aumentarModal.op!.id, quantidade, preco, data);
            setAumentarModal({ op: null, open: false });
          }}
        />
      )}

      {editarModal.open && editarModal.op && (
        <ModalEditarOperacao 
          op={editarModal.op}
          gruposExistentes={gruposCadastrados}
          onClose={() => setEditarModal({ op: null, open: false })}
          onConfirm={(campos) => {
            editarOperacao(editarModal.op!.id, campos);
            setEditarModal({ op: null, open: false });
          }}
        />
      )}

      {agruparModal.open && agruparModal.op && (
        <ModalAgruparEstrategia
          isOpen={agruparModal.open}
          op={agruparModal.op}
          todasOperacoes={operacoes}
          gruposExistentes={gruposCadastrados}
          onClose={() => setAgruparModal({ op: null, open: false })}
          onSalvar={(opIds, grupo) => {
            atribuirGrupoEstrategia(opIds, grupo);
            setAgruparModal({ op: null, open: false });
          }}
        />
      )}

      {excluirModal.open && excluirModal.op && (
        <ModalExcluirOperacao 
          op={excluirModal.op}
          onClose={() => setExcluirModal({ op: null, open: false })}
          onConfirm={() => {
            excluirOperacao(excluirModal.op!.id);
            setExcluirModal({ op: null, open: false });
          }}
        />
      )}

      {editarEventoModal.open && editarEventoModal.op && editarEventoModal.evento && (
        <ModalEditarEvento 
          op={editarEventoModal.op}
          evento={editarEventoModal.evento}
          onClose={() => setEditarEventoModal({ op: null, evento: null, open: false })}
          onConfirm={(novosCampos) => {
            editarEvento(editarEventoModal.op!.id, editarEventoModal.evento!.id, novosCampos);
            setEditarEventoModal({ op: null, evento: null, open: false });
          }}
        />
      )}

      {travaModalOp && (
        <ModalTrava
          op={travaModalOp}
          onClose={() => setTravaModalOpId(null)}
          onAdicionar={(dados) => adicionarTrava(travaModalOp.id, dados)}
          onEditar={(travaId, dados) => editarTrava(travaModalOp.id, travaId, dados)}
          onExcluir={(travaId) => excluirTrava(travaModalOp.id, travaId)}
        />
      )}
    </div>
  );
}

interface OperacaoCardProps {
  key?: any;
  op: Operacao;
  onEncerrar: () => void;
  onDividir: () => void;
  onRolar: () => void;
  onAumentar: () => void;
  onEditar: () => void;
  onExcluir: () => void;
  onAgrupar: () => void;
  onTrava: () => void;
  onFiltrarEstrategia?: (grupo: string) => void;
  onEditEvent: (evt: EventoOperacao) => void;
  onDeleteEvent: (evtId: string) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

function OperacaoCard({ 
  op, 
  onEncerrar, 
  onDividir, 
  onRolar, 
  onAumentar, 
  onEditar, 
  onExcluir, 
  onAgrupar,
  onTrava,
  onFiltrarEstrategia,
  onEditEvent, 
  onDeleteEvent, 
  isExpanded, 
  onToggleExpand 
}: OperacaoCardProps) {
  const daysLeft = differenceInDays(new Date(op.vencimentoAtual), new Date());
  const resumoTravas = calcularResumoTravas(op);
  const isVenda = op.direcaoInicial === 'V';
  
  let daysColor = "text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-900/20";
  if (daysLeft <= 15 && daysLeft > 5) daysColor = "text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-900/20";
  if (daysLeft <= 5) daysColor = "text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-900/20";

  return (
    <div className="bg-white dark:bg-slate-800 rounded-md card-shadow border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden transition-all hover:border-slate-300 dark:hover:border-slate-600">
      <div className="p-4 flex-1">
        <div className="flex justify-between items-start mb-3">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100 flex-wrap">
              {op.ativo}
              <span className={`px-1.5 py-0.5 rounded-sm text-[9px] font-bold ${op.direcaoInicial === 'V' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                {op.direcaoInicial === 'V' ? 'VENDA' : 'COMPRA'}
              </span>
              <span className="px-1.5 py-0.5 rounded-sm text-[9px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                {op.tipoOpcao}
              </span>
            </h3>
            {op.grupoEstrategia && (
              <div className="mt-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFiltrarEstrategia?.(op.grupoEstrategia!);
                  }}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800/80 transition-colors cursor-pointer shadow-2xs"
                  title={`Filtrar por esta estratégia: ${op.grupoEstrategia}`}
                >
                  <Layers className="w-3 h-3 text-indigo-500" />
                  <span>{op.grupoEstrategia}</span>
                </button>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-1.5">
            {isVenda && (
              <button
                type="button"
                onClick={onTrava}
                title="Adicionar trava"
                className={`transition-colors p-1 cursor-pointer ${
                  resumoTravas.temTravas
                    ? 'text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300'
                    : 'text-slate-400 hover:text-teal-600 dark:hover:text-teal-400'
                }`}
              >
                {resumoTravas.temTravas ? (
                  <ShieldCheck className="w-3.5 h-3.5 fill-teal-500/20" />
                ) : (
                  <Shield className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button 
              onClick={onAgrupar}
              title={op.grupoEstrategia ? `Gerenciar estratégia (${op.grupoEstrategia})` : "Agrupar em estratégia"}
              className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors p-1 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={onEditar}
              title="Editar operação"
              className="text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors p-1"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={onExcluir}
              title="Excluir operação permanentemente"
              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors p-1"
            >
              <X className="w-4 h-4" />
            </button>
            <div className={`ml-1 px-2 py-0.5 rounded-sm text-[9px] font-bold ${daysColor}`}>
              {daysLeft} dias
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Quantidade Atual</p>
            <p className="font-bold font-mono text-sm text-slate-800 dark:text-slate-200">{op.quantidadeAtual}</p>
          </div>
          <div>
            <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Strike Atual</p>
            <p className="font-bold font-mono text-sm text-slate-800 dark:text-slate-200">{op.strikeAtual > 0 ? formatCurrency(op.strikeAtual) : '—'}</p>
          </div>
          <div>
            <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Preço Médio Atual</p>
            <p className="font-bold font-mono text-sm text-slate-800 dark:text-slate-200">{formatCurrency(op.precoMedioAtual)}</p>
          </div>
          <div>
            <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Vencimento Atual</p>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{formatDate(op.vencimentoAtual)}</p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
          <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Prêmio Líquido Acumulado</p>
          <p className={`text-lg font-bold font-mono tracking-tighter ${op.premioLiquidoAcumulado >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {formatCurrency(op.premioLiquidoAcumulado)}
          </p>

          {resumoTravas.temTravas && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-700/70 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Custo da trava</span>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-rose-600 dark:text-rose-400">
                  -{formatCurrency(resumoTravas.custoLiquidoTotal)}
                  <button
                    type="button"
                    onClick={onTrava}
                    title="Editar trava"
                    className="text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors p-0.5 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-700/50">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Prêmio após trava</span>
                <span className={`font-mono font-bold text-sm tracking-tight ${resumoTravas.premioAposTrava >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {formatCurrency(resumoTravas.premioAposTrava)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Breakeven com trava</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                  {formatCurrency(resumoTravas.breakevenComTrava)}
                </span>
              </div>

              {resumoTravas.aviso ? (
                <div className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 rounded px-2 py-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{resumoTravas.aviso.texto}</span>
                </div>
              ) : resumoTravas.perdaMaxima !== null ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-slate-500 dark:text-slate-400">Perda máxima</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    {formatCurrency(resumoTravas.perdaMaxima)}
                  </span>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Events Timeline Accordion */}
      <div className="border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/10">
        <button 
          onClick={onToggleExpand}
          className="w-full px-4 py-2 text-[9px] uppercase font-bold text-slate-500 flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors tracking-wider"
        >
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            Ver histórico / timeline ({op.historicoEventos?.length || 0})
          </span>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        
        {isExpanded && (
          <div className="px-4 pb-4 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
            <div className="relative border-l-2 border-slate-200 dark:border-slate-700 ml-2.5 pl-4 space-y-4 pt-1">
              {(op.historicoEventos || []).map((evt, idx) => {
                let dotColor = "bg-blue-500";
                if (evt.tipo === 'aumento') dotColor = "bg-amber-500";
                if (evt.tipo === 'divisao') dotColor = "bg-sky-500";
                if (evt.tipo === 'rolagem') dotColor = "bg-violet-500";
                if (evt.tipo === 'edicao') dotColor = "bg-slate-400";
                if (evt.tipo === 'encerramento') dotColor = "bg-emerald-500";
                if (evt.tipo === 'trava') dotColor = "bg-teal-500";

                return (
                  <div key={evt.id || idx} className="relative group/evt text-xs">
                    {/* Circle Dot on Timeline Line */}
                    <span className={`absolute -left-[22px] mt-1 w-2.5 h-2.5 rounded-full ring-4 ring-white dark:ring-slate-800 ${dotColor}`} />
                    
                    <div className="flex justify-between items-start gap-2">
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-mono font-bold text-slate-400 block">{formatDate(evt.data)}</span>
                        <p className="text-slate-700 dark:text-slate-300 font-medium leading-relaxed">{evt.detalhes}</p>
                      </div>
                      
                      {/* Interactive inline editing for rolagem, aumento, and opening events */}
                      {evt.tipo !== 'edicao' && evt.tipo !== 'encerramento' && evt.tipo !== 'trava' && (
                        <div className="opacity-0 group-hover/evt:opacity-100 transition-opacity flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm p-0.5 shadow-sm">
                          <button 
                            onClick={() => onEditEvent(evt)}
                            title="Editar evento"
                            className="text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 p-0.5 transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          {evt.tipo !== 'abertura' && (
                            <button 
                              onClick={() => onDeleteEvent(evt.id)}
                              title="Excluir evento do histórico"
                              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-0.5 transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 flex gap-2">
        <button 
          onClick={onEncerrar}
          className="flex-1 py-1.5 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-sm shadow-sm text-[10px] uppercase tracking-wider font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors cursor-pointer"
        >
          Encerrar
        </button>
        <button 
          onClick={onDividir}
          className="py-1.5 px-3 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/80 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 rounded-sm shadow-sm text-[10px] uppercase tracking-wider font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
          title="Dividir operação em duas"
        >
          <Scissors className="w-3.5 h-3.5" />
          Dividir
        </button>
        <button 
          onClick={onAumentar}
          className="py-1.5 px-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-sm shadow-sm text-[10px] uppercase tracking-wider font-extrabold transition-colors flex items-center justify-center gap-1 cursor-pointer"
          title="Aumentar posição"
        >
          <Plus className="w-3.5 h-3.5" />
          Aumentar
        </button>
        <button 
          onClick={onRolar}
          className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-sm shadow-sm text-[10px] uppercase tracking-wider font-bold transition-colors cursor-pointer"
        >
          Rolar
        </button>
      </div>
    </div>
  );
}

// Keep local components ModalEncerrar and ModalRolar so we don't break existing page dependencies
function ModalEncerrar({ 
  op, 
  onClose, 
  onConfirm,
  onVincularDivida 
}: { 
  op: Operacao; 
  onClose: () => void; 
  onConfirm: (p: number, d: string, valoresRecebidosTravas?: Record<string, number>) => void;
  onVincularDivida: (p: number, d: string, resProj: number, valoresRecebidosTravas?: Record<string, number>) => void;
}) {
  const [preco, setPreco] = useState('');
  const [data, setData] = useState(new Date().toISOString().split('T')[0]);
  const travas = Array.isArray(op.travas) ? op.travas : [];
  const isVenda = op.direcaoInicial === 'V';
  const temTravasVenda = isVenda && travas.length > 0;

  const [valoresRecebidosStr, setValoresRecebidosStr] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const t of travas) {
      init[t.id] = (t.valorRecebido || 0).toString();
    }
    return init;
  });

  const parsedPreco = parseFloat(preco.replace(',', '.'));
  const isPrecoValido = preco.trim() !== '' && !isNaN(parsedPreco) && parsedPreco >= 0;
  const p = isPrecoValido ? parsedPreco : 0;

  const valoresRecebidosNum: Record<string, number> = {};
  let travasComValores = travas;
  if (temTravasVenda) {
    travasComValores = travas.map(t => {
      const raw = valoresRecebidosStr[t.id] ?? '0';
      const parsed = parseFloat(raw.replace(',', '.'));
      const val = !isNaN(parsed) && parsed >= 0 ? parsed : 0;
      valoresRecebidosNum[t.id] = val;
      return { ...t, valorRecebido: val };
    });
  }
  const custoLiquidoTravas = temTravasVenda ? calcularCustoLiquidoTravas(travasComValores) : 0;
  
  let resultadoProjetado = 0;
  if (isVenda) {
    resultadoProjetado = op.premioLiquidoAcumulado - (op.quantidadeAtual * p) - custoLiquidoTravas;
  } else {
    resultadoProjetado = op.premioLiquidoAcumulado + (op.quantidadeAtual * p);
  }

  const temResultadoNaoZero = Math.abs(resultadoProjetado) > 0.001;
  const podeVincular = isPrecoValido && !!data && temResultadoNaoZero;
  const podeEncerrar = isPrecoValido && !!data;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-lg max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800">
        <div className="flex justify-between items-center p-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold">Encerrar Operação</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Data do Encerramento *
            </label>
            <input 
              type="date" required value={data} onChange={(e) => setData(e.target.value)}
              className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Preço de {isVenda ? 'Recompra' : 'Venda'} (R$) *
              </label>
              <button
                type="button"
                onClick={() => setPreco('0')}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Virou Pó (R$ 0,00)
              </button>
            </div>
            <input 
              type="number" 
              step="0.01" 
              min="0" 
              required 
              placeholder="0,00"
              value={preco} 
              onChange={(e) => setPreco(e.target.value)}
              className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            />
            {preco.trim() !== '' && (!isPrecoValido) && (
              <p className="text-[10px] text-rose-500 mt-1">
                Informe um valor numérico válido maior ou igual a zero.
              </p>
            )}
          </div>

          {temTravasVenda && (
            <div className="p-3 rounded border border-teal-200/80 dark:border-teal-900/50 bg-teal-50/40 dark:bg-teal-950/20 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Custo líquido da{travas.length > 1 ? 's travas' : ' trava'}
                </span>
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                  -{formatCurrency(custoLiquidoTravas)}
                </span>
              </div>

              {travas.map((t, idx) => (
                <div key={t.id} className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Valor recebido na venda da trava{travas.length > 1 ? ` #${idx + 1}` : ''} (R$)
                    <span className="text-slate-400 font-mono ml-1">
                      ({t.quantidade.toLocaleString('pt-BR')}x • custo {formatCurrency(calcularCustoBrutoTrava(t))})
                    </span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    value={valoresRecebidosStr[t.id] ?? '0'}
                    onChange={(e) =>
                      setValoresRecebidosStr(prev => ({ ...prev, [t.id]: e.target.value }))
                    }
                    className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded mt-4 border border-slate-200 dark:border-slate-700 space-y-1">
            {temTravasVenda && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 pb-1.5 mb-1.5 border-b border-slate-200 dark:border-slate-700">
                <div className="flex justify-between">
                  <span>Prêmio líquido acumulado</span>
                  <span className="font-mono">{formatCurrency(op.premioLiquidoAcumulado)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Recompra ({op.quantidadeAtual.toLocaleString('pt-BR')}x)</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400">-{formatCurrency(op.quantidadeAtual * p)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Custo líquido da{travas.length > 1 ? 's travas' : ' trava'}</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400">-{formatCurrency(custoLiquidoTravas)}</span>
                </div>
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Resultado Final Projetado</p>
            <p className={`text-xl font-bold font-mono ${resultadoProjetado >= 0 ? 'text-green-600 dark:text-green-500' : 'text-red-600 dark:text-red-500'}`}>
              {formatCurrency(resultadoProjetado)}
            </p>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
          <button onClick={onClose} className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm cursor-pointer">
            Cancelar
          </button>
          
          <button
            type="button"
            onClick={() => podeVincular && onVincularDivida(p, data, resultadoProjetado, temTravasVenda ? valoresRecebidosNum : undefined)}
            disabled={!podeVincular}
            title={!isPrecoValido ? "Informe um preço válido antes de vincular" : (!temResultadoNaoZero ? "Resultado zero não possui valor para vincular à dívida" : "Vincular à Dívida")}
            className="flex-1 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 disabled:opacity-50 disabled:cursor-not-allowed font-semibold rounded-sm text-xs transition-colors shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            Vincular à Dívida
          </button>

          <button 
            type="button"
            onClick={() => podeEncerrar && onConfirm(p, data, temTravasVenda ? valoresRecebidosNum : undefined)} 
            disabled={!podeEncerrar}
            className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-sm text-xs font-semibold transition-colors shadow-sm cursor-pointer"
          >
            Confirmar Encerramento
          </button>
        </div>
      </div>
    </div>
  );
}

function ModalRolar({ op, onClose, onConfirm }: { op: Operacao, onClose: () => void, onConfirm: (d: any) => void }) {
  const [data, setData] = useState(new Date().toISOString().split('T')[0]);
  const [novoAtivo, setNovoAtivo] = useState(op.ativo);
  const [precoRecompra, setPrecoRecompra] = useState('');
  const [precoVendaNova, setPrecoVendaNova] = useState('');
  const [quantidadeNova, setQuantidadeNova] = useState(op.quantidadeAtual.toString());
  const [strikeNovo, setStrikeNovo] = useState(op.strikeAtual > 0 ? op.strikeAtual.toString() : '');
  const { opcoesVencimentos, vencimentoSugerido } = useMemo(() => {
    const editados = carregarVencimentosEditados();
    const lista = obterProximos12Vencimentos(editados);
    const sugerido = obterVencimentoMesSeguinte(op.vencimentoAtual, editados);
    const jaExiste = lista.some(item => item.chaveMes === sugerido.chaveMes);
    const opcoes = jaExiste
      ? lista
      : [...lista, sugerido].sort((a, b) => a.chaveMes.localeCompare(b.chaveMes));
    return { opcoesVencimentos: opcoes, vencimentoSugerido: sugerido };
  }, [op.vencimentoAtual]);

  const [novoVencimento, setNovoVencimento] = useState(() => vencimentoSugerido.dataISO);
  const mesVencimentoSelecionado = opcoesVencimentos.find(v => v.dataISO === novoVencimento)?.chaveMes || '';

  const isVenda = op.direcaoInicial === 'V';
  const pr = parseFloat(precoRecompra) || 0;
  const pvn = parseFloat(precoVendaNova) || 0;
  const qn = parseInt(quantidadeNova, 10) || op.quantidadeAtual;

  let premioLiquidoDaRolagem = 0;
  if (isVenda) {
    premioLiquidoDaRolagem = (qn * pvn) - (op.quantidadeAtual * pr);
  } else {
    premioLiquidoDaRolagem = (op.quantidadeAtual * pr) - (qn * pvn);
  }

  const novoPremioAcumulado = op.premioLiquidoAcumulado + premioLiquidoDaRolagem;
  const novoPrecoMedio = qn > 0 ? Math.abs(novoPremioAcumulado) / qn : 0;

  const nomeOpcaoFinal = novoAtivo.trim().toUpperCase() || op.ativo;
  const mudouNome = nomeOpcaoFinal !== op.ativo;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-lg max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800 my-auto">
        <div className="flex justify-between items-center p-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold">Rolar Operação</h3>
            <p className="text-[11px] text-slate-400">Opção atual: <span className="font-semibold text-slate-700 dark:text-slate-300 font-mono">{op.ativo}</span></p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Data da Rolagem</label>
              <input type="date" required value={data} onChange={(e) => setData(e.target.value)} className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Novo Nome da Opção (Ticker)</label>
              <input 
                type="text" 
                required 
                value={novoAtivo} 
                onChange={(e) => setNovoAtivo(e.target.value.toUpperCase())} 
                placeholder={`Ex: ${op.ativo}`}
                className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono" 
              />
            </div>
            
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">
                {isVenda ? 'Preço Recompra (R$)' : 'Preço Venda (R$)'}
              </label>
              <input type="number" step="0.01" min="0" required value={precoRecompra} onChange={(e) => setPrecoRecompra(e.target.value)} placeholder="Ex: 0.85" className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono" />
            </div>
            
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">
                {isVenda ? 'Preço Venda Nova (R$)' : 'Preço Compra Nova (R$)'}
              </label>
              <input type="number" step="0.01" min="0" required value={precoVendaNova} onChange={(e) => setPrecoVendaNova(e.target.value)} placeholder="Ex: 1.40" className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono" />
            </div>
            
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Nova Quantidade</label>
              <input type="number" step="1" min="1" required value={quantidadeNova} onChange={(e) => setQuantidadeNova(e.target.value)} className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono" />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Novo Strike (R$) (opcional)</label>
              <input type="number" step="0.01" min="0.01" placeholder="Opcional" value={strikeNovo} onChange={(e) => setStrikeNovo(e.target.value)} className="w-full rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono" />
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Novo Vencimento</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={mesVencimentoSelecionado}
                  onChange={(e) => {
                    const encontrado = opcoesVencimentos.find(v => v.chaveMes === e.target.value);
                    if (encontrado) {
                      setNovoVencimento(encontrado.dataISO);
                    }
                  }}
                  aria-label="Selecionar mês de vencimento"
                  className="sm:w-44 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Selecionar mês...</option>
                  {opcoesVencimentos.map(v => (
                    <option key={v.chaveMes} value={v.chaveMes}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={novoVencimento}
                  onChange={(e) => setNovoVencimento(e.target.value)}
                  className="flex-1 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded mt-4 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
            {mudouNome && (
              <div className="flex justify-between items-center pb-1.5 border-b border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400">Novo Nome da Opção</span>
                <span className="font-bold font-mono text-blue-600 dark:text-blue-400">{nomeOpcaoFinal}</span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-slate-500 dark:text-slate-400">Resultado desta Rolagem</span>
              <span className={`font-bold font-mono ${premioLiquidoDaRolagem >= 0 ? 'text-green-600 dark:text-green-500' : 'text-red-600 dark:text-red-500'}`}>
                {formatCurrency(premioLiquidoDaRolagem)}
              </span>
            </div>
            <div className="flex justify-between items-center border-t border-slate-200 dark:border-slate-700 pt-1.5">
              <span className="text-slate-500 dark:text-slate-400">Novo Prêmio Acumulado</span>
              <span className={`font-bold font-mono ${novoPremioAcumulado >= 0 ? 'text-green-600 dark:text-green-500' : 'text-red-600 dark:text-red-500'}`}>
                {formatCurrency(novoPremioAcumulado)}
              </span>
            </div>
            <div className="flex justify-between items-center border-t border-slate-200 dark:border-slate-700 pt-1.5">
              <span className="text-slate-500 dark:text-slate-400">Novo Preço Médio (Ref)</span>
              <span className="font-bold font-mono">{formatCurrency(novoPrecoMedio)}</span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex gap-2">
          <button onClick={onClose} className="flex-1 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm">Cancelar</button>
          <button 
            onClick={() => {
              if(pr>0 && pvn>0 && qn>0 && novoVencimento) {
                onConfirm({
                  data,
                  novoAtivo: nomeOpcaoFinal,
                  strikeAnterior: op.strikeAtual,
                  strikeNovo: strikeNovo.trim() ? (parseFloat(strikeNovo) || 0) : 0,
                  quantidadeAnterior: op.quantidadeAtual,
                  quantidadeNova: qn,
                  precoRecompra: pr,
                  precoVendaNova: pvn,
                  novoVencimento
                });
              }
            }} 
            disabled={!novoVencimento || qn<=0}
            className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-sm text-xs font-semibold transition-colors shadow-sm"
          >
            Confirmar Rolagem
          </button>
        </div>
      </div>
    </div>
  );
}

function OperacaoEncerradaCard({
  op,
  onEditar,
  onExcluir,
  onAgrupar,
  onTrava,
  onFiltrarEstrategia,
  dividas
}: {
  key?: any;
  op: Operacao;
  onEditar: () => void;
  onExcluir: () => void;
  onAgrupar: () => void;
  onTrava: () => void;
  onFiltrarEstrategia?: (grupo: string) => void;
  dividas: Divida[];
}) {
  const dividaVinculada = op.dividaVinculadaId ? dividas.find(d => d.id === op.dividaVinculadaId) : null;
  const temVinculo = op.valorVinculadoDivida !== null && op.valorVinculadoDivida !== undefined && op.valorVinculadoDivida !== 0;
  const valorVinculadoAbs = Math.abs(op.valorVinculadoDivida || 0);
  const isAmortizacao = (op.valorVinculadoDivida || 0) > 0;
  const isVenda = op.direcaoInicial === 'V';
  const temTravas = (op.travas?.length ?? 0) > 0;
  const custoLiquidoTravas = temTravas ? calcularCustoLiquidoTravas(op.travas) : 0;

  return (
    <div className="bg-white dark:bg-slate-800 rounded-md card-shadow border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden opacity-95 hover:border-slate-300 dark:hover:border-slate-600 transition-all">
      <div className="p-4 flex-1">
        <div className="flex justify-between items-start mb-2.5">
          <div>
            <h3 className="text-base font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100 flex-wrap">
              {op.ativo}
              <span className={`px-1.5 py-0.5 rounded-sm text-[9px] font-bold ${op.direcaoInicial === 'V' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                {op.direcaoInicial === 'V' ? 'VENDA' : 'COMPRA'}
              </span>
              <span className="px-1.5 py-0.5 rounded-sm text-[9px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                {op.tipoOpcao}
              </span>
            </h3>
            {op.grupoEstrategia && (
              <div className="mt-1">
                <button
                  type="button"
                  onClick={() => onFiltrarEstrategia?.(op.grupoEstrategia!)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60"
                >
                  <Layers className="w-3 h-3 text-indigo-500" />
                  <span>{op.grupoEstrategia}</span>
                </button>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-1">
            <span className="px-2 py-0.5 rounded-sm text-[9px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              ENCERRADA
            </span>
            {isVenda && (
              <button
                type="button"
                onClick={onTrava}
                title={temTravas ? "Gerenciar trava" : "Adicionar trava"}
                className={`p-1 cursor-pointer transition-colors ${
                  temTravas
                    ? 'text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300'
                    : 'text-slate-400 hover:text-teal-600 dark:hover:text-teal-400'
                }`}
              >
                {temTravas ? (
                  <ShieldCheck className="w-3.5 h-3.5 fill-teal-500/20" />
                ) : (
                  <Shield className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button 
              onClick={onAgrupar} 
              title="Gerenciar estratégia" 
              className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 p-1 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={onEditar} 
              title="Editar operação" 
              className="text-slate-400 hover:text-blue-500 dark:hover:text-blue-400 p-1 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={onExcluir} 
              title="Excluir operação permanentemente" 
              className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs mb-3">
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-semibold block">Quantidade</span>
            <p className="font-mono font-bold text-slate-700 dark:text-slate-200">{op.quantidadeAtual}</p>
          </div>
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-semibold block">Data Encerramento</span>
            <p className="font-bold text-slate-700 dark:text-slate-200">{formatDate(op.dataEncerramento!)}</p>
          </div>
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-semibold block">Preço Encerramento</span>
            <p className="font-mono font-bold text-slate-700 dark:text-slate-200">{formatCurrency(op.precoEncerramento ?? 0)}</p>
          </div>
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-semibold block">Strike</span>
            <p className="font-mono font-bold text-slate-700 dark:text-slate-200">{op.strikeAtual > 0 ? formatCurrency(op.strikeAtual) : '—'}</p>
          </div>
        </div>

        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
          <div>
            <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Resultado Final</p>
            <p className={`text-base font-bold font-mono ${(op.resultadoFinal ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {formatCurrency(op.resultadoFinal ?? 0)}
            </p>
            {isVenda && temTravas && (
              <p className="text-[10px] font-mono text-rose-600 dark:text-rose-400 mt-0.5">
                Trava já descontada: -{formatCurrency(custoLiquidoTravas)}
              </p>
            )}
          </div>
          {temVinculo && (
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
              isAmortizacao
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
            }`}>
              {isAmortizacao ? `💰 ${formatCurrency(valorVinculadoAbs)} amortizado` : `📌 ${formatCurrency(valorVinculadoAbs)} dívida`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
