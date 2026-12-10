import { useEffect, useRef } from 'react';

export default function SearchBar({
    value,
    onChange,
    onSearch,
    syncedValue = '',
    placeholder = 'Cari...',
    className = 'w-full sm:max-w-sm',
}) {
    const isFirstRender = useRef(true);
    const onSearchRef = useRef(onSearch);
    onSearchRef.current = onSearch;

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        if (value === (syncedValue || '')) return;

        const timer = setTimeout(() => {
            onSearchRef.current(value);
        }, 300);

        return () => clearTimeout(timer);
    }, [value, syncedValue]);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSearch(value);
    };

    const handleClear = () => {
        onChange('');
        onSearch('');
    };

    return (
        <form onSubmit={handleSubmit} className={`flex items-center gap-2 ${className}`}>
            <div className="relative flex-1">
                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                <input
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="w-full pl-9 pr-8 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                />
                {value && (
                    <button
                        type="button"
                        onClick={handleClear}
                        title="Bersihkan pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                        <i className="ri-close-circle-line"></i>
                    </button>
                )}
            </div>
            <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors shrink-0"
            >
                Cari
            </button>
        </form>
    );
}
