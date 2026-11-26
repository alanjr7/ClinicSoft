import { useState, useEffect, useRef, useCallback } from 'react';
import { router } from '@inertiajs/react';
import axios from 'axios';

export interface AiChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    created_at?: string;
}

interface SpeechRecognitionAlternativeLike {
    transcript: string;
}

interface SpeechRecognitionResultLike {
    0: SpeechRecognitionAlternativeLike;
    isFinal: boolean;
}

interface SpeechRecognitionEventLike {
    results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    onstart: (() => void) | null;
    onend: (() => void) | null;
    onerror: ((e: { error?: string }) => void) | null;
    onresult: ((e: SpeechRecognitionEventLike) => void) | null;
    start: () => void;
    stop: () => void;
}

function getCsrfHeaders(): Record<string, string> {
    const token = document
        .querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
        ?.getAttribute('content');
    return token ? { 'X-CSRF-TOKEN': token } : {};
}

function stripMarkdownForSpeech(text: string): string {
    return text
        .replace(/#{1,6}\s?/g, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/`(.*?)`/g, '$1')
        .replace(/[-•]\s+/g, ', ')
        .replace(/\n+/g, '. ')
        .trim();
}

export function useClinicAiAgent(autoLoadHistory = true) {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<AiChatMessage[]>([]);
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [enableVoiceFeedback, setEnableVoiceFeedback] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
    const hasLoadedRef = useRef(false);

    const stopSpeaking = useCallback(() => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        setIsSpeaking(false);
    }, []);

    const speakText = useCallback(
        (rawText: string) => {
            if (!enableVoiceFeedback || typeof window === 'undefined' || !('speechSynthesis' in window)) {
                return;
            }
            window.speechSynthesis.cancel();
            const clean = stripMarkdownForSpeech(rawText);
            if (!clean) return;

            const utterance = new SpeechSynthesisUtterance(clean);
            utterance.lang = 'es-BO';
            utterance.rate = 1.05;
            utterance.onstart = () => setIsSpeaking(true);
            utterance.onend = () => setIsSpeaking(false);
            utterance.onerror = () => setIsSpeaking(false);
            window.speechSynthesis.speak(utterance);
        },
        [enableVoiceFeedback]
    );

    const loadHistory = useCallback(async () => {
        setIsLoadingHistory(true);
        try {
            const res = await axios.get('/ai-agent/history', {
                headers: getCsrfHeaders(),
            });
            if (res.data?.success && res.data?.data) {
                setConversationId(res.data.data.conversation_id ?? null);
                setMessages(Array.isArray(res.data.data.messages) ? res.data.data.messages : []);
            }
        } catch {
            // Silently ignore history fetch errors to keep UI responsive
        } finally {
            setIsLoadingHistory(false);
        }
    }, []);

    useEffect(() => {
        if (autoLoadHistory && !hasLoadedRef.current) {
            hasLoadedRef.current = true;
            loadHistory();
        }
    }, [autoLoadHistory, loadHistory]);

    useEffect(() => {
        return () => {
            stopSpeaking();
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch {
                    // ignore
                }
            }
        };
    }, [stopSpeaking]);

    const sendMessage = useCallback(
        async (text: string) => {
            const trimmed = text.trim();
            if (!trimmed || isProcessing) return;

            setError(null);
            stopSpeaking();

            const optimisticUserMsg: AiChatMessage = {
                id: `tmp-user-${Date.now()}`,
                role: 'user',
                content: trimmed,
                created_at: new Date().toISOString(),
            };

            setMessages((prev) => [...prev, optimisticUserMsg]);
            setIsProcessing(true);

            try {
                const res = await axios.post(
                    '/ai-agent/message',
                    {
                        message: trimmed,
                        conversation_id: conversationId,
                    },
                    { headers: getCsrfHeaders() }
                );

                const payload = res.data?.data;
                if (payload?.conversation_id) {
                    setConversationId(payload.conversation_id);
                }

                const replyText =
                    payload?.text ||
                    'No recibí respuesta del asistente. Por favor intenta nuevamente.';

                const assistantMsg: AiChatMessage = {
                    id: `tmp-ai-${Date.now()}`,
                    role: 'assistant',
                    content: replyText,
                    created_at: new Date().toISOString(),
                };

                setMessages((prev) => [...prev, assistantMsg]);
                speakText(replyText);

                // Si el agente ejecutó una acción real en BD (venta, cita, pago, stock, etc.), recargar la vista actual en vivo
                if (payload?.mutated) {
                    router.reload({ preserveScroll: true });
                }
            } catch (err: unknown) {
                const msg =
                    axios.isAxiosError(err) && err.response?.data?.message
                        ? String(err.response.data.message)
                        : 'No se pudo conectar con el asistente IA. Intenta de nuevo.';
                setError(msg);
            } finally {
                setIsProcessing(false);
            }
        },
        [conversationId, isProcessing, speakText, stopSpeaking]
    );

    const resetConversation = useCallback(async () => {
        stopSpeaking();
        setError(null);
        try {
            await axios.post('/ai-agent/reset', {}, { headers: getCsrfHeaders() });
        } catch {
            // Reset locally even if network fails
        }
        setConversationId(null);
        setMessages([]);
    }, [stopSpeaking]);

    const toggleVoiceInput = useCallback(
        (onTranscript?: (text: string) => void) => {
            if (isRecording && recognitionRef.current) {
                recognitionRef.current.stop();
                setIsRecording(false);
                return;
            }

            if (typeof window === 'undefined') return;
            const SpeechRecognitionCtor =
                (window as unknown as Record<string, new () => SpeechRecognitionLike>).SpeechRecognition ||
                (window as unknown as Record<string, new () => SpeechRecognitionLike>).webkitSpeechRecognition;

            if (!SpeechRecognitionCtor) {
                setError('Tu navegador no soporta dictado por voz. Usa Chrome o Edge.');
                return;
            }

            setError(null);
            stopSpeaking();

            const recognition = new SpeechRecognitionCtor();
            recognition.lang = 'es-BO';
            recognition.interimResults = false;
            recognition.continuous = false;

            recognition.onstart = () => setIsRecording(true);
            recognition.onend = () => setIsRecording(false);
            recognition.onerror = () => {
                setIsRecording(false);
                setError('No se pudo capturar el audio del micrófono.');
            };
            recognition.onresult = (event) => {
                const transcript = event.results?.[0]?.[0]?.transcript?.trim();
                if (transcript) {
                    if (onTranscript) {
                        onTranscript(transcript);
                    } else {
                        sendMessage(transcript);
                    }
                }
            };

            recognitionRef.current = recognition;
            recognition.start();
        },
        [isRecording, sendMessage, stopSpeaking]
    );

    const toggleVoiceFeedback = useCallback(() => {
        setEnableVoiceFeedback((prev) => {
            if (prev) stopSpeaking();
            return !prev;
        });
    }, [stopSpeaking]);

    return {
        isOpen,
        setIsOpen,
        messages,
        conversationId,
        isLoadingHistory,
        isProcessing,
        isRecording,
        isSpeaking,
        enableVoiceFeedback,
        error,
        setError,
        loadHistory,
        sendMessage,
        resetConversation,
        toggleVoiceInput,
        toggleVoiceFeedback,
        stopSpeaking,
    };
}
