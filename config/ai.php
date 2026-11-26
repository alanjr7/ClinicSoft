<?php

return [
    'default_provider' => env('AI_PROVIDER', 'gemini'),

    'providers' => [
        'gemini' => [
            'api_key'     => env('GEMINI_API_KEY'),
            'model'       => env('GEMINI_MODEL', 'gemini-2.5-flash'),
            'base_url'    => env('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai'),
            'temperature' => (float) env('GEMINI_TEMPERATURE', 0.25),
            'max_tokens'  => (int) env('GEMINI_MAX_TOKENS', 1200),
        ],
    ],

    'max_history_messages' => 8,
    'verify_ssl'           => env('AI_VERIFY_SSL', false),
];
