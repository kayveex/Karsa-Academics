import { useEffect, useMemo, useRef, useState } from 'react';

export default function SearchSelect({
    options = [],
    value = '',
    onChange,
    placeholder = 'Pilih item...',
    searchPlaceholder = 'Ketik untuk mencari...',
    emptyOptionLabel = 'Semua',
    allowEmpty = true,
    className = '',
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const containerRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 20);
        } else {
            setQuery('');
        }
    }, [isOpen]);

    const selectedOption = useMemo(
        () => options.find((opt) => String(opt.value) === String(value)) || null,
        [options, value]
    );

    const filteredOptions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return options;
        return options.filter(
            (opt) =>
                opt.label.toLowerCase().includes(q) ||
                (opt.sublabel || '').toLowerCase().includes(q)
        );
    }, [options, query]);

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 hover:border-sky-400 focus:ring-2 focus:ring-sky-500/30 text-left flex items-center justify-between gap-2 transition-colors"
            >
                <span className="truncate text-slate-800 dark:text-slate-100 font-medium">
                    {selectedOption ? selectedOption.label : emptyOptionLabel || placeholder}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                    {allowEmpty && value !== '' && (
                        <span
                            role="button"
                            tabIndex={-1}
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange('');
                                setIsOpen(false);
                            }}
                            title="Reset pilihan"
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                        >
                            <i className="ri-close-circle-line"></i>
                        </span>
                    )}
                    <i className={`ri-arrow-down-s-line text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}></i>
                </div>
            </button>

            {isOpen && (
                <div className="absolute left-0 right-0 mt-1.5 z-40 bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden min-w-[230px]">
                    <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                        <div className="relative">
                            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={searchPlaceholder}
                                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => setQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <i className="ri-close-circle-line text-xs"></i>
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                        {allowEmpty && (
                            <button
                                type="button"
                                onClick={() => {
                                    onChange('');
                                    setIsOpen(false);
                                }}
                                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors ${
                                    value === ''
                                        ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 font-semibold'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                }`}
                            >
                                <span>{emptyOptionLabel}</span>
                                {value === '' && <i className="ri-check-line"></i>}
                            </button>
                        )}

                        {filteredOptions.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-slate-400">
                                Tidak ada hasil untuk "{query}".
                            </div>
                        ) : (
                            filteredOptions.map((opt) => {
                                const active = String(value) === String(opt.value);
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => {
                                            onChange(String(opt.value));
                                            setIsOpen(false);
                                        }}
                                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                                            active
                                                ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold'
                                                : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                        }`}
                                    >
                                        <div className="min-w-0">
                                            <div className="text-xs truncate">{opt.label}</div>
                                            {opt.sublabel && (
                                                <div className="text-[10px] text-slate-400 truncate">{opt.sublabel}</div>
                                            )}
                                        </div>
                                        {active && <i className="ri-check-line text-sky-500 shrink-0"></i>}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
