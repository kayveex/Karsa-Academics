import { Link } from '@inertiajs/react';

export default function Pagination({ paginator }) {
    if (!paginator || !paginator.links || paginator.last_page <= 1) {
        return null;
    }

    return (
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
            <div className="text-slate-500 dark:text-slate-400">
                Menampilkan <span className="font-semibold text-slate-900 dark:text-white">{paginator.from ?? 0}</span>
                {' - '}
                <span className="font-semibold text-slate-900 dark:text-white">{paginator.to ?? 0}</span> dari{' '}
                <span className="font-semibold text-slate-900 dark:text-white">{paginator.total}</span> data
            </div>

            <div className="flex flex-wrap items-center gap-1">
                {paginator.links.map((link, index) => {
                    const label = link.label
                        .replace('&laquo; Previous', '«')
                        .replace('Next &raquo;', '»');

                    if (!link.url) {
                        return (
                            <span
                                key={`${index}-${label}`}
                                className="px-3 py-1.5 rounded-lg text-slate-400 dark:text-slate-600 cursor-not-allowed select-none"
                            >
                                {label}
                            </span>
                        );
                    }

                    return (
                        <Link
                            key={`${index}-${label}`}
                            href={link.url}
                            preserveScroll
                            preserveState
                            className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                                link.active
                                    ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/20'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            {label}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
