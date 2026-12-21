import { useMemo, useRef, useState } from "react";
import { useDebouncedSearch } from "../../../../app/useDebouncedValue";
import { createFileRoute } from "@tanstack/react-router";
import { useDismiss } from "../../../../app/useDismiss";
import { useAnchoredMenu } from "../../../../app/useAnchoredMenu";
import { AsyncState } from "../../../../app/AsyncState";
import { useToast } from "../../../../app/toastContext";
import {
  CloseIcon,
  GenerateTokenModal,
  TokenOutput,
} from "../../../../app/generateTokenModal";
import {
  TOKEN_TYPES,
  getTokenGenerationError,
  useGenerateToken,
  useTokenGenerationRequests,
  type GenerateTokenInput,
  type GeneratedToken,
  type TokenGenerationRequest,
  type TokenType,
  tokenGenerationRequestsQueryOptions,
} from "../../../../features/admin-meters/adminTokenQueries";
import { queryClient } from "../../../../lib/queryClient";

export const Route = createFileRoute("/admin/_admin/generate-token/")({
  // Warm this page's first query on hover or click; never waits for it.
  loader: () => {
    void queryClient.prefetchQuery(tokenGenerationRequestsQueryOptions({ page: 1, limit: PAGE_SIZE }));
  },
  component: MtgPage,
});

const PAGE_SIZE = 20;

type DetailRow = {
  label: string;
  value: string;
};

function MtgPage() {
  const generateToken = useGenerateToken();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [tokenType, setTokenType] = useState<TokenType | "">("");
  const [newestFirst, setNewestFirst] = useState(true);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<TokenGenerationRequest | null>(
    null,
  );
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generatedToken, setGeneratedToken] = useState<GeneratedToken | null>(
    null,
  );
  const [generateFieldErrors, setGenerateFieldErrors] = useState<
    Record<string, string>
  >({});
  const deferredSearch = useDebouncedSearch(search);
  const logsQuery = useTokenGenerationRequests({
    search: deferredSearch || undefined,
    tokenType: tokenType || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const pagination = logsQuery.data?.pagination;
  const currentPage = pagination?.page ?? page;
  const pageSize = pagination?.limit ?? PAGE_SIZE;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const logs = useMemo(
    () => sortByCreatedAt(logsQuery.data?.items ?? [], newestFirst),
    [logsQuery.data, newestFirst],
  );
  const isEmpty = !logsQuery.isPending && logs.length === 0;

  const openGenerateModal = () => {
    generateToken.reset();
    setGeneratedToken(null);
    setGenerateFieldErrors({});
    setGenerateOpen(true);
  };

  const closeGenerateModal = () => {
    if (generateToken.isPending) return;
    setGenerateOpen(false);
    setGeneratedToken(null);
    setGenerateFieldErrors({});
  };

  const handleGenerate = async (input: GenerateTokenInput) => {
    setGenerateFieldErrors({});
    try {
      const result = await generateToken.mutateAsync(input);
      setGeneratedToken({...result, tokenType: input.tokenType});
      showToast({
        title: "Token generated",
        message: `${input.tokenType} for meter ${input.meterNo}.`,
        variant: "success",
      });
    } catch (error) {
      const apiError = getTokenGenerationError(error);
      setGenerateFieldErrors(apiError.fields);
      showToast({
        title: apiError.message,
        message:
          [
            ...new Set(Object.values(apiError.fields)),
            apiError.requestId ? `Request ID: ${apiError.requestId}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        variant: "error",
      });
    }
  };

  const clearGenerateFieldError = (field: string) => {
    setGenerateFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const allPageSelected =
    logs.length > 0 && logs.every((log) => selectedIds.includes(log.id));

  const toggleAllOnPage = () => {
    const pageIds = logs.map((log) => log.id);
    setSelectedIds((prev) =>
      allPageSelected
        ? prev.filter((id) => !pageIds.includes(id))
        : [...new Set([...prev, ...pageIds])],
    );
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="dash">
      <header className="dash-toolbar dash-head-row">
        <div className="dash-head">
          <h1 className="dash-title">MTG</h1>
          <p className="dash-subtitle">Generate tokens for Meters</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={openGenerateModal}
        >
          Generate Token <PlusCircleIcon />
        </button>
      </header>

      <div className="dash-tabs" role="tablist">
        <button
          type="button"
          className="dash-tab is-active"
          role="tab"
          aria-selected="true"
        >
          Token Logs
        </button>
      </div>

      <div className="dash-toolbar">
        <div className="dash-filters">
          <div className="table-search">
            <input
              type="search"
              placeholder="Search Meter..."
              aria-label="Search token logs"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <SearchIcon />
          </div>
          <TokenTypeFilterDropdown
            value={tokenType}
            onChange={(nextType) => {
              setTokenType(nextType);
              setPage(1);
            }}
          />
          <button
            type="button"
            className="filter-btn"
            aria-label={newestFirst ? "Sort oldest first" : "Sort newest first"}
            onClick={() => setNewestFirst((prev) => !prev)}
          >
            Sort <SortIcon />
          </button>
        </div>
      </div>

      <AsyncState
        isPending={logsQuery.isPending}
        error={logsQuery.error}
        onRetry={() => void logsQuery.refetch()}
      >
        {isEmpty ? (
          <div className="meter-empty">
            <p className="meter-empty-text">No token logs found.</p>
          </div>
        ) : (
          <>
            <div className="table-scroll" aria-busy={logsQuery.isFetching}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="col-check">
                      <input
                        type="checkbox"
                        aria-label="Select all rows"
                        checked={allPageSelected}
                        onChange={toggleAllOnPage}
                      />
                    </th>
                    <th>S/N</th>
                    <th>Timestamp</th>
                    <th>Organization</th>
                    <th>Meter Number</th>
                    <th>Token Type</th>
                    <th>Reason</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, index) => (
                    <TokenLogRow
                      key={log.id}
                      log={log}
                      serial={String(
                        (currentPage - 1) * pageSize + index + 1,
                      ).padStart(2, "0")}
                      isSelected={selectedIds.includes(log.id)}
                      isMenuOpen={openMenuId === log.id}
                      onToggleSelect={() => toggleRow(log.id)}
                      onToggleMenu={() =>
                        setOpenMenuId((prev) =>
                          prev === log.id ? null : log.id,
                        )
                      }
                      onCloseMenu={() => setOpenMenuId(null)}
                      onViewDetails={() => {
                        setOpenMenuId(null);
                        setSelectedLog(log);
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            <TokenLogsPagination
              currentPage={currentPage}
              totalPages={totalPages}
              isFetching={logsQuery.isFetching}
              onPageChange={setPage}
            />
          </>
        )}
      </AsyncState>

      {selectedLog ? (
        <TokenDetailsModal
          log={selectedLog}
          onClose={() => setSelectedLog(null)}
        />
      ) : null}

      {generateOpen ? (
        <GenerateTokenModal
          isSubmitting={generateToken.isPending}
          fieldErrors={generateFieldErrors}
          generatedToken={generatedToken}
          onFieldChange={clearGenerateFieldError}
          onClose={closeGenerateModal}
          onSubmit={(input) => void handleGenerate(input)}
        />
      ) : null}
    </div>
  );
}

function TokenLogRow({
  log,
  serial,
  isSelected,
  isMenuOpen,
  onToggleSelect,
  onToggleMenu,
  onCloseMenu,
  onViewDetails,
}: {
  log: TokenGenerationRequest;
  serial: string;
  isSelected: boolean;
  isMenuOpen: boolean;
  onToggleSelect: () => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onViewDetails: () => void;
}) {
  return (
    <tr>
      <td className="col-check">
        <input
          type="checkbox"
          aria-label={`Select row ${serial}`}
          checked={isSelected}
          onChange={onToggleSelect}
        />
      </td>
      <td>{serial}</td>
      <td>{formatTokenTimestamp(log.createdAt)}</td>
      <td>{log.organisationName || "—"}</td>
      <td>{log.meterNo || "—"}</td>
      <td>{log.tokenType}</td>
      <td title={log.reason}>{formatReasonPreview(log.reason)}</td>
      <td className="col-actions">
        <RowActions
          isOpen={isMenuOpen}
          onToggle={onToggleMenu}
          onClose={onCloseMenu}
          onViewDetails={onViewDetails}
        />
      </td>
    </tr>
  );
}

function TokenLogsPagination({
  currentPage,
  totalPages,
  isFetching,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  isFetching: boolean;
  onPageChange: (page: number) => void;
}) {
  const pageNumbers = buildPageNumbers(currentPage, totalPages);

  return (
    <nav className="pagination" aria-label="Token logs pagination">
      <button
        type="button"
        className="page-nav"
        disabled={currentPage <= 1 || isFetching}
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
      >
        &lt; Previous
      </button>
      <div className="page-numbers">
        {pageNumbers.map((entry, idx) =>
          entry === "ellipsis" ? (
            <span key={`ellipsis-${idx}`} className="page-gap">
              ...
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              className={`page-num${currentPage === entry ? " is-active" : ""}`}
              aria-current={currentPage === entry ? "page" : undefined}
              disabled={isFetching}
              onClick={() => onPageChange(entry)}
            >
              {entry}
            </button>
          ),
        )}
      </div>
      <button
        type="button"
        className="page-nav"
        disabled={currentPage >= totalPages || isFetching}
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
      >
        Next &gt;
      </button>
    </nav>
  );
}

function TokenTypeFilterDropdown({
  value,
  onChange,
}: {
  value: TokenType | "";
  onChange: (value: TokenType | "") => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, () => setOpen(false), open);
  const { anchorRef, menuStyle } = useAnchoredMenu(open);

  const select = (nextValue: TokenType | "") => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div className="filter-dropdown" ref={ref}>
      <button
        type="button"
        ref={anchorRef}
        className="filter-btn"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        Filter <ChevronRightIcon />
      </button>
      {open ? (
        <div className="row-menu" style={menuStyle} role="menu">
          <button
            type="button"
            className={`row-menu-item${value === "" ? " is-active" : ""}`}
            role="menuitem"
            onClick={() => select("")}
          >
            All token types
          </button>
          {TOKEN_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={`row-menu-item${value === type ? " is-active" : ""}`}
              role="menuitem"
              onClick={() => select(type)}
            >
              {type}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function RowActions({
  isOpen,
  onToggle,
  onClose,
  onViewDetails,
}: {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onViewDetails: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, isOpen);
  const { anchorRef, menuStyle } = useAnchoredMenu(isOpen);

  return (
    <div className="row-actions" ref={ref}>
      <button
        type="button"
        ref={anchorRef}
        className="row-kebab"
        aria-label="Row actions"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <KebabIcon />
      </button>
      {isOpen ? (
        <div className="row-menu" style={menuStyle} role="menu">
          <button
            type="button"
            className="row-menu-item"
            role="menuitem"
            onClick={onViewDetails}
          >
            <DocumentIcon /> View Details
          </button>
        </div>
      ) : null}
    </div>
  );
}

function TokenDetailsModal({
  log,
  onClose,
}: {
  log: TokenGenerationRequest;
  onClose: () => void;
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  useDismiss(modalRef, onClose);
  const rowPairs = chunkPairs(getTokenDetailRows(log));

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-token-details-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <div>
            <h2 id="view-token-details-title" className="modal-title">
              View Token Details
            </h2>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="modal-body">
          {rowPairs.map((pair) => (
            <div
              className="modal-grid"
              key={pair.map((row) => row.label).join("-")}
            >
              {pair.map((row) => (
                <div className="modal-field" key={row.label}>
                  <label>{row.label}</label>
                  <div>{row.value}</div>
                </div>
              ))}
            </div>
          ))}
          <div className="modal-grid">
            <div className="modal-field modal-field-wide">
              <label>Token Generated</label>
              <div className="modal-input" style={{ minHeight: "88px" }}>
                <TokenOutput
                  tokenType={log.tokenType}
                  token={log.token}
                  emptyText="Token not available for this entry."
                />
              </div>
            </div>
          </div>
          <div className="modal-foot">
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function detailRow(label: string, value: string | number | null): DetailRow {
  return { label, value: formatDetailValue(value) };
}

function getParameterRows(log: TokenGenerationRequest): DetailRow[] {
  switch (log.tokenType.trim().toLowerCase()) {
    case "kct token":
      return [
        detailRow("KRN1", log.meterType),
        detailRow("KRN2", log.toMeterType),
        detailRow("Initial SGC", log.sgc),
        detailRow("New SGC", log.toSgc),
        detailRow("Initial Tariff Index", log.ti),
        detailRow("New Tariff Index", log.toTi),
        detailRow(
          "Number of KCT Tokens",
          log.allow === null ? null : log.allow ? 3 : 2,
        ),
      ];
    case "clear tamper token":
      return [
        detailRow("KRN", log.meterType),
        detailRow("SGC", log.sgc),
        detailRow("Tariff Index", log.ti),
        detailRow("Unit", log.unit),
      ];
    default:
      return [
        detailRow("KRN1", log.meterType1),
        detailRow("KRN2", log.meterType),
        detailRow("Initial SGC", log.oldSgc),
        detailRow("New SGC", log.sgc),
        detailRow("Initial Tariff Index", log.oldTi),
        detailRow("New Tariff Index", log.ti),
        detailRow("Unit", log.unit),
      ];
  }
}

function getTokenDetailRows(log: TokenGenerationRequest): DetailRow[] {
  return [
    detailRow("Meter Number", log.meterNo || null),
    ...getParameterRows(log),
    detailRow("Generated By", (log.tokenType)),
    detailRow("Reason", log.reason || null),
    detailRow("Timestamp", formatTokenTimestamp(log.createdAt)),
  ];
}


function chunkPairs<T>(items: T[]): T[][] {
  const pairs: T[][] = [];
  for (let index = 0; index < items.length; index += 2) {
    pairs.push(items.slice(index, index + 2));
  }
  return pairs;
}

function sortByCreatedAt(logs: TokenGenerationRequest[], newestFirst: boolean) {
  return [...logs].sort((a, b) => {
    const diff =
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return newestFirst ? -diff : diff;
  });
}

function buildPageNumbers(
  current: number,
  total: number,
): Array<number | "ellipsis"> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = [...new Set([1, current - 1, current, current + 1, total])]
    .filter((pageNumber) => pageNumber >= 1 && pageNumber <= total)
    .sort((a, b) => a - b);

  return pages.flatMap((pageNumber, index) =>
    index > 0 && pageNumber - pages[index - 1] > 1
      ? (["ellipsis", pageNumber] as const)
      : [pageNumber],
  );
}

function formatTokenTimestamp(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}; ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatReasonPreview(reason: string) {
  const trimmed = reason.trim();
  if (!trimmed) return "—";
  if (trimmed.length <= 12) return trimmed;
  return `${trimmed.slice(0, 8)}....`;
}

function formatDetailValue(value: string | number | boolean | null) {
  if (value === null) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function PlusCircleIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

function SortIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 5v14M8 5l-3 3M8 5l3 3" />
      <path d="M16 19V5M16 19l-3-3M16 19l3-3" />
    </svg>
  );
}

function KebabIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h4" />
    </svg>
  );
}