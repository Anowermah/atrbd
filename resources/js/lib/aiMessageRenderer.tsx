import React from 'react';
import { Link } from '@inertiajs/react';

const SAFE_INTERNAL_PATHS =
    /\/(explore|ai-studio|ai-voice|remove-bg|news-card\/maker|news-card\/video|news-card\/buy-pack|daily-card|checker|bots|tools|pricing|design-resources|creator\/studio)(?:[?#][^\s)>,.]*)?/g;

function isSafeHref(url: string): boolean {
    const trimmed = url.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
        return true;
    }
    return /^https?:\/\//i.test(trimmed);
}

function renderInlineTokens(
    line: string,
    keyPrefix: string,
    isUser: boolean,
    onNavigate?: () => void
): React.ReactNode[] {
    const linkClass = isUser
        ? 'underline decoration-white/80 font-bold hover:text-amber-200 break-all'
        : 'text-brand-700 hover:text-brand-800 underline decoration-brand-300 font-bold break-all';
    const codeClass = isUser
        ? 'px-1 py-0.5 rounded bg-white/20 font-mono text-[0.9em]'
        : 'px-1.5 py-0.5 rounded bg-emerald-50 text-brand-800 border border-emerald-100 font-mono text-[0.9em]';

    // Tokenize markdown links, bold, inline code, external URLs, and safe internal route paths
    const tokenRegex = new RegExp(
        `(\\[([^\\]]+)\\]\\(([^)]+)\\)|\\*\\*([^*]+)\\*\\*|\`([^\`]+)\`|https?:\\/\\/[^\\s<]+|${SAFE_INTERNAL_PATHS.source})`,
        'g'
    );

    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let tokenIdx = 0;

    while ((match = tokenRegex.exec(line)) !== null) {
        if (match.index > lastIndex) {
            nodes.push(line.slice(lastIndex, match.index));
        }

        const full = match[0];
        const mdLabel = match[2];
        const mdHref = match[3];
        const boldText = match[4];
        const codeText = match[5];
        const key = `${keyPrefix}-${tokenIdx++}`;

        if (mdLabel && mdHref) {
            if (isSafeHref(mdHref)) {
                nodes.push(
                    mdHref.startsWith('/') ? (
                        <Link key={key} href={mdHref} onClick={onNavigate} className={linkClass}>
                            {mdLabel}
                        </Link>
                    ) : (
                        <a
                            key={key}
                            href={mdHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={linkClass}
                        >
                            {mdLabel}
                        </a>
                    )
                );
            } else {
                nodes.push(mdLabel);
            }
        } else if (boldText) {
            nodes.push(
                <strong key={key} className="font-extrabold">
                    {boldText}
                </strong>
            );
        } else if (codeText) {
            nodes.push(
                <code key={key} className={codeClass}>
                    {codeText}
                </code>
            );
        } else if (full.startsWith('http://') || full.startsWith('https://')) {
            const cleanUrl = full.replace(/[.,;!?)]+$/, '');
            const trailing = full.slice(cleanUrl.length);
            nodes.push(
                <a
                    key={key}
                    href={cleanUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                >
                    {cleanUrl}
                </a>
            );
            if (trailing) nodes.push(trailing);
        } else if (full.startsWith('/') && isSafeHref(full)) {
            nodes.push(
                <Link key={key} href={full} onClick={onNavigate} className={linkClass}>
                    {full}
                </Link>
            );
        } else {
            nodes.push(full);
        }

        lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < line.length) {
        nodes.push(line.slice(lastIndex));
    }

    return nodes;
}

export function renderAiMessage(
    text: string,
    isUser = false,
    onNavigate?: () => void
): React.ReactNode {
    if (!text) return null;
    const lines = text.split(/\r?\n/);

    return (
        <div className="space-y-1 break-words">
            {lines.map((rawLine, idx) => {
                const trimmed = rawLine.trim();
                if (trimmed === '') {
                    return <div key={`sp-${idx}`} className="h-1" />;
                }

                const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
                if (bulletMatch) {
                    return (
                        <div key={`li-${idx}`} className="flex items-start gap-1.5 pl-1">
                            <span className={isUser ? 'text-amber-200 font-bold' : 'text-brand-600 font-bold'}>•</span>
                            <span className="flex-1">{renderInlineTokens(bulletMatch[1], `l${idx}`, isUser, onNavigate)}</span>
                        </div>
                    );
                }

                const numMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
                if (numMatch) {
                    return (
                        <div key={`ol-${idx}`} className="flex items-start gap-1.5 pl-1">
                            <span className={isUser ? 'text-amber-200 font-bold shrink-0' : 'text-brand-700 font-bold shrink-0'}>
                                {numMatch[1]}.
                            </span>
                            <span className="flex-1">{renderInlineTokens(numMatch[2], `n${idx}`, isUser, onNavigate)}</span>
                        </div>
                    );
                }

                return (
                    <p key={`p-${idx}`} className="leading-relaxed">
                        {renderInlineTokens(rawLine, `p${idx}`, isUser, onNavigate)}
                    </p>
                );
            })}
        </div>
    );
}

export function canSpeakInBrowser(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
    try {
        if (canSpeakInBrowser()) {
            window.speechSynthesis.cancel();
        }
    } catch {
        // noop
    }
}

export function speakAiText(text: string, lang: 'bn' | 'en', onEnd?: () => void): void {
    if (!canSpeakInBrowser()) return;
    try {
        window.speechSynthesis.cancel();
        const cleaned = text
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/\*\*([^*]+)\*\*/g, '$1')
            .replace(/`([^`]+)`/g, '$1')
            .replace(/https?:\/\/\S+/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!cleaned) {
            onEnd?.();
            return;
        }
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
        utterance.rate = 0.98;
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find((v) =>
            lang === 'bn' ? v.lang.toLowerCase().startsWith('bn') : v.lang.toLowerCase().startsWith('en')
        );
        if (preferred) utterance.voice = preferred;
        utterance.onend = () => onEnd?.();
        utterance.onerror = () => onEnd?.();
        window.speechSynthesis.speak(utterance);
    } catch {
        onEnd?.();
    }
}
