import React from 'react';

interface MarkdownMessageProps {
    content: string;
}

function renderInline(text: string): React.ReactNode[] {
    const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return tokens.map((token, idx) => {
        if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
            return (
                <strong key={idx} className="font-semibold text-[#111827] dark:text-white">
                    {token.slice(2, -2)}
                </strong>
            );
        }
        if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
            return (
                <code
                    key={idx}
                    className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 text-[12px] font-mono"
                >
                    {token.slice(1, -1)}
                </code>
            );
        }
        if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
            return (
                <em key={idx} className="italic">
                    {token.slice(1, -1)}
                </em>
            );
        }
        return <React.Fragment key={idx}>{token}</React.Fragment>;
    });
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const blocks: React.ReactNode[] = [];

    let listItems: string[] = [];
    let listOrdered = false;

    const flushList = (keyPrefix: number) => {
        if (listItems.length === 0) return;
        const Tag = listOrdered ? 'ol' : 'ul';
        blocks.push(
            <Tag
                key={`list-${keyPrefix}`}
                className={`${
                    listOrdered ? 'list-decimal' : 'list-disc'
                } pl-5 my-1.5 space-y-1 text-sm leading-relaxed`}
            >
                {listItems.map((item, i) => (
                    <li key={i}>{renderInline(item)}</li>
                ))}
            </Tag>
        );
        listItems = [];
    };

    lines.forEach((rawLine, index) => {
        const line = rawLine.trim();

        if (!line) {
            flushList(index);
            return;
        }

        const ulMatch = line.match(/^[-*•]\s+(.*)$/);
        if (ulMatch) {
            if (listItems.length > 0 && listOrdered) flushList(index);
            listOrdered = false;
            listItems.push(ulMatch[1]);
            return;
        }

        const olMatch = line.match(/^\d+\.\s+(.*)$/);
        if (olMatch) {
            if (listItems.length > 0 && !listOrdered) flushList(index);
            listOrdered = true;
            listItems.push(olMatch[1]);
            return;
        }

        flushList(index);

        if (line.startsWith('### ')) {
            blocks.push(
                <h4 key={index} className="font-bold text-sm text-sky-700 dark:text-sky-400 mt-2.5 mb-1">
                    {renderInline(line.slice(4))}
                </h4>
            );
            return;
        }

        if (line.startsWith('## ')) {
            blocks.push(
                <h3 key={index} className="font-bold text-sm text-[#111827] dark:text-white mt-2.5 mb-1">
                    {renderInline(line.slice(3))}
                </h3>
            );
            return;
        }

        if (line.startsWith('# ')) {
            blocks.push(
                <h2 key={index} className="font-bold text-base text-[#111827] dark:text-white mt-2 mb-1">
                    {renderInline(line.slice(2))}
                </h2>
            );
            return;
        }

        blocks.push(
            <p key={index} className="text-sm leading-relaxed my-1">
                {renderInline(line)}
            </p>
        );
    });

    flushList(lines.length);

    return <div className="space-y-0.5 break-words">{blocks}</div>;
}
