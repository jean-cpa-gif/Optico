import React, { useState, useEffect } from 'react';
import { X, Calendar } from 'lucide-react';
import {
  ItemVencimento,
  VencimentosEditadosMap,
  carregarVencimentosEditados,
  obterProximos12Vencimentos,
  parseDataBRParaISO,
  salvarVencimentosEditados,
} from '@/lib/vencimentos';

interface ModalVencimentosProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (editados: VencimentosEditadosMap) => void;
}

function aplicarMascaraDataBR(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

export function ModalVencimentos({ isOpen, onClose, onSaved }: ModalVencimentosProps) {
  const [itens, setItens] = useState<ItemVencimento[]>([]);
  const [valoresInput, setValoresInput] = useState<Record<string, string>>({});
  const [erros, setErros] = useState<Record<string, string>>({});
  const [editadosBase, setEditadosBase] = useState<VencimentosEditadosMap>({});

  useEffect(() => {
    if (!isOpen) return;
    const salvos = carregarVencimentosEditados();
    const proximos = obterProximos12Vencimentos(salvos);
    setEditadosBase(salvos);
    setItens(proximos);
    const iniciais: Record<string, string> = {};
    for (const item of proximos) {
      iniciais[item.chaveMes] = item.dataBR;
    }
    setValoresInput(iniciais);
    setErros({});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (chaveMes: string, raw: string) => {
    const masked = aplicarMascaraDataBR(raw);
    setValoresInput(prev => ({ ...prev, [chaveMes]: masked }));
    if (erros[chaveMes]) {
      setErros(prev => {
        const next = { ...prev };
        delete next[chaveMes];
        return next;
      });
    }
  };

  const handleSalvar = () => {
    const novosErros: Record<string, string> = {};
    const novosEditados: VencimentosEditadosMap = { ...editadosBase };

    for (const item of itens) {
      const texto = (valoresInput[item.chaveMes] || '').trim();
      const iso = parseDataBRParaISO(texto);
      if (!iso) {
        novosErros[item.chaveMes] = 'Use uma data válida (dd/mm/aaaa).';
        continue;
      }

      // Se a data já havia sido editada, mantém salva.
      // Se o usuário alterou o valor em relação ao exibido/automático, salva como editada.
      if (iso !== item.dataAutomaticaISO) {
        novosEditados[item.chaveMes] = iso;
      } else if (novosEditados[item.chaveMes] && iso !== item.dataISO) {
        // Usuário voltou explicitamente à terceira sexta automática
        delete novosEditados[item.chaveMes];
      }
    }

    if (Object.keys(novosErros).length > 0) {
      setErros(novosErros);
      return;
    }

    salvarVencimentosEditados(novosEditados);
    onSaved?.(novosEditados);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-lg max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800 my-auto overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Vencimentos</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Próximos 12 meses (padrão: 3ª sexta-feira)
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

        <div className="p-4 space-y-2 max-h-[65vh] overflow-y-auto">
          {itens.map((item) => {
            const valor = valoresInput[item.chaveMes] ?? item.dataBR;
            const erro = erros[item.chaveMes];
            return (
              <div
                key={item.chaveMes}
                className="flex flex-col gap-1 py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {item.label}
                    </span>
                    {item.editado && (
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/60">
                        Editada
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="dd/mm/aaaa"
                    value={valor}
                    onChange={(e) => handleChange(item.chaveMes, e.target.value)}
                    className={`w-32 rounded-sm border px-2.5 py-1 text-xs font-mono text-center bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                      erro
                        ? 'border-rose-400 dark:border-rose-600 focus:ring-rose-500'
                        : 'border-slate-300 dark:border-slate-700 focus:ring-blue-500'
                    }`}
                  />
                </div>
                {erro && (
                  <p className="text-[10px] text-rose-600 dark:text-rose-400 text-right">{erro}</p>
                )}
              </div>
            );
          })}
          <p className="text-[10px] text-slate-400 pt-2">
            Alterações valem apenas para os próximos cadastros e não modificam operações já existentes.
          </p>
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
            onClick={handleSalvar}
            className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-sm text-xs font-semibold transition-colors shadow-sm cursor-pointer"
          >
            Salvar Datas
          </button>
        </div>
      </div>
    </div>
  );
}
