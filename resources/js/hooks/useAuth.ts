/**
 * useAuth — reads the auth.user shared prop injected by HandleInertiaRequests.
 * No HTTP calls, no localStorage tokens. The user data comes directly from the server.
 */
import { usePage, router } from '@inertiajs/react';

export interface AuthUser {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    phone?: string | null;
    avatar_url: string | null;
    global_role: 'superadmin' | 'user' | 'area';
    tenant_id: string | null;
    tenant_name: string | null;
    role: 'owner' | 'admin' | 'doctor' | 'staff' | 'area_admin' | null;
    permissions: string[];
    tenant_modules?: string[];
    ai_enabled?: boolean;
}

export type AppModule =
    | 'dashboard'
    | 'ai_chat'
    | 'patients'
    | 'appointments'
    | 'surgeries'
    | 'clinical'
    | 'clinical_history'
    | 'radiographs'
    | 'budgets'
    | 'packages'
    | 'payments'
    | 'inventory'
    | 'accounting'
    | 'reports'
    | 'public_view'
    | 'settings'
    | 'audit_log'
    | 'chat_guide';

export function useAuth() {
    const { auth } = usePage<{ auth: { user: AuthUser | null } }>().props;
    const user = auth?.user ?? null;

    const logout = () => {
        router.post('/logout');
    };

    const hasModule = (module: AppModule): boolean => {
        if (!user) return false;
        if (user.global_role === 'superadmin') return true;

        // Regla 1 (SUPERADMIN): Si el SuperAdmin desactivó el módulo para la clínica, NADIE puede verlo
        const canonicalModule = module === 'clinical_history' ? 'clinical' : module;
        if (Array.isArray(user.tenant_modules)) {
            if (!user.tenant_modules.includes(canonicalModule) && !user.tenant_modules.includes(module)) {
                return false;
            }
        }

        // Regla 2: Administradores y propietarios acceden a todos los módulos habilitados de su clínica
        if (user.role === 'admin' || user.role === 'owner') return true;

        // Regla 3: Dashboard, Configuración y Chat Guía si la clínica los tiene habilitados
        if (module === 'dashboard' || module === 'settings' || module === 'chat_guide') {
            return true;
        }

        // Regla 4: Doctores y staff solo ven los módulos asignados por el admin de su clínica
        if (user.permissions?.includes(module) || user.permissions?.includes(canonicalModule)) {
            return true;
        }
        if (module === 'radiographs' && user.permissions?.includes('clinical')) {
            return true;
        }
        if (module === 'public_view' && user.permissions?.includes('appointments')) {
            return true;
        }

        return false;
    };

    const isTenantModuleEnabled = (module: string): boolean => {
        if (!user) return false;
        if (user.global_role === 'superadmin') return true;
        const tenantModules = user.tenant_modules ?? [];
        return tenantModules.includes(module);
    };

    return {
        user,
        isAuthenticated: !!user,
        logout,
        hasModule,
        isTenantModuleEnabled,
    };
}
