import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { ProjectRecord, TeamMember, TeamMemberId } from '../types/operations';
import {
  MAPPABLE_FIELDS,
  autoDetectMapping,
  buildProjectsFromMappedRows,
  downloadBlankExcelTemplate,
  parseSpreadsheetFile,
  type ParsedSheetData,
  type ProjectFieldKey,
} from '../utils/excelService';

interface ExcelImportModalProps {
  isOpen: boolean;
  existingProjects: ProjectRecord[];
  teamMembers: TeamMember[];
  currentMemberId: TeamMemberId;
  onClose: () => void;
  onImportProjects: (imported: ProjectRecord[], mode: 'append' | 'merge') => void;
}

export function ExcelImportModal({
  isOpen,
  existingProjects,
  teamMembers,
  currentMemberId,
  onClose,
  onImportProjects,
}: ExcelImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsed, setParsed] = useState<ParsedSheetData | null>(null);
  const [mapping, setMapping] = useState<Partial<Record<ProjectFieldKey, string>>>({});
  const [importMode, setImportMode] = useState<'append' | 'merge'>('merge');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const previewProjects = useMemo(() => {
    if (!parsed) return [];
    return buildProjectsFromMappedRows(
      parsed.rows.slice(0, 3),
      mapping,
      existingProjects,
      teamMembers,
      currentMemberId,
    );
  }, [parsed, mapping, existingProjects, teamMembers, currentMemberId]);

  if (!isOpen) return null;

  const handleFileSelected = async (file: File) => {
    setError('');
    setLoading(true);
    try {
      const result = await parseSpreadsheetFile(file);
      setParsed(result);
      setMapping(autoDetectMapping(result.headers));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read spreadsheet file.');
      setParsed(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmImport = () => {
    if (!parsed) return;
    if (!mapping.name && !mapping.clientName) {
      setError('Please map at least "Project / Event Name" or "Client / Customer Name".');
      return;
    }
    const built = buildProjectsFromMappedRows(
      parsed.rows,
      mapping,
      existingProjects,
      teamMembers,
      currentMemberId,
    );
    if (built.length === 0) {
      setError('No valid project rows could be created with the selected mapping.');
      return;
    }
    onImportProjects(built, importMode);
    setParsed(null);
    onClose();
  };

  const handleClose = () => {
    setParsed(null);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2A1F1A]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Import projects from Excel or CSV"
    >
      <div className="bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F5ECE0]/80 border-b border-[#E4D5C3] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#C45D28]" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#2A1F1A]">
                Import Projects from Excel / CSV
              </h2>
              <p className="text-xs text-[#6C5A4E]">
                Upload .xlsx, .xls, or .csv files and map columns directly into Atlas Trails.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="p-2 rounded-lg text-[#6C5A4E] hover:text-[#2A1F1A] hover:bg-[#EDE0CE] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#9E2A2B]/10 border border-[#9E2A2B]/30 text-xs font-medium text-[#9E2A2B]"
            >
              {error}
            </div>
          )}

          {/* Upload Zone + Template Download */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#F5ECE0]/60 border border-[#E4D5C3]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#C45D28]/12 flex items-center justify-center shrink-0">
                <Upload className="w-5 h-5 text-[#C45D28]" aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#2A1F1A]">
                  {parsed ? `${parsed.fileName} (${parsed.rows.length} rows)` : 'Select spreadsheet file'}
                </div>
                <div className="text-xs text-[#6C5A4E]">
                  {parsed
                    ? `Sheet: ${parsed.sheetName} · ${parsed.headers.length} columns detected`
                    : 'Supports .xlsx, .xls, and .csv'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={downloadBlankExcelTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E4D5C3] bg-[#FFFDF9] hover:bg-[#EDE0CE] text-xs font-semibold text-[#2A1F1A] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#8E352E]" aria-hidden="true" />
                <span>Download Blank Template</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C45D28] hover:bg-[#AD4F1F] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{loading ? 'Reading...' : parsed ? 'Choose Another File' : 'Upload File'}</span>
              </button>
            </div>
          </div>

          {parsed && (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider">
                    Column Mapping
                  </h3>
                  <div className="flex items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === 'merge'}
                        onChange={() => setImportMode('merge')}
                        className="accent-[#C45D28]"
                      />
                      <span>Update matching IDs &amp; add new</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={importMode === 'append'}
                        onChange={() => setImportMode('append')}
                        className="accent-[#C45D28]"
                      />
                      <span>Add all as new entries</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {MAPPABLE_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className="p-2.5 rounded-lg border border-[#E4D5C3] bg-[#FFFDF9]"
                    >
                      <label className="block text-[11px] font-semibold text-[#6C5A4E] mb-1">
                        {field.label}
                        {field.required && <span className="text-[#9E2A2B]"> *</span>}
                      </label>
                      <select
                        value={mapping[field.key] || ''}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [field.key]: e.target.value || undefined,
                          }))
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#F5ECE0]/60 border border-[#E4D5C3] text-xs text-[#2A1F1A] focus:outline-none focus:border-[#C45D28]"
                      >
                        <option value="">— Skip / Default —</option>
                        {parsed.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {previewProjects.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#8E352E] uppercase tracking-wider mb-2">
                    Preview (First {previewProjects.length} Mapped Rows)
                  </h3>
                  <div className="border border-[#E4D5C3] rounded-lg overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F5ECE0]/70 border-b border-[#E4D5C3] text-[#6C5A4E]">
                          <th className="py-2 px-3">ID</th>
                          <th className="py-2 px-3">Project Name</th>
                          <th className="py-2 px-3">Client</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3">Stage</th>
                          <th className="py-2 px-3 text-right">Deal (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4D5C3]/60">
                        {previewProjects.map((p, i) => (
                          <tr key={`${p.id}-${i}`}>
                            <td className="py-2 px-3 font-mono text-[#8E352E]">{p.id}</td>
                            <td className="py-2 px-3 font-medium text-[#2A1F1A]">{p.name}</td>
                            <td className="py-2 px-3 text-[#6C5A4E]">{p.clientName}</td>
                            <td className="py-2 px-3 text-[#6C5A4E]">{p.eventType}</td>
                            <td className="py-2 px-3">{p.stage}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              ₹{p.totalAmount.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F5ECE0]/80 border-t border-[#E4D5C3] flex items-center justify-between gap-3">
          <span className="text-xs text-[#6C5A4E]">
            {parsed ? `${parsed.rows.length} total rows ready` : 'Waiting for spreadsheet upload'}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg border border-[#E4D5C3] bg-[#FFFDF9] hover:bg-[#EDE0CE] text-xs font-semibold text-[#2A1F1A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!parsed}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C45D28] hover:bg-[#AD4F1F] disabled:opacity-45 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Import {parsed ? parsed.rows.length : ''} Projects</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
