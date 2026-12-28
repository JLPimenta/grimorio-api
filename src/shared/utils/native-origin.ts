/**
 * Origem do app iOS. O iOS não deixa o app usar https no WebView, então ele abre
 * no mesmo domínio do site, com o esquema `capacitor`. Nenhuma página da web
 * consegue enviar essa origem.
 */
export function getNativeAppOrigin(frontendUrl: string | undefined): string | null {
    if (!frontendUrl) return null;
    try {
        return `capacitor://${new URL(frontendUrl).hostname}`;
    } catch {
        return null;
    }
}

/** Origens liberadas no CORS: o site (e o app Android, que usa a mesma) e o app iOS. */
export function getAllowedOrigins(frontendUrl: string): string[] {
    const native = getNativeAppOrigin(frontendUrl);
    return native ? [frontendUrl, native] : [frontendUrl];
}
