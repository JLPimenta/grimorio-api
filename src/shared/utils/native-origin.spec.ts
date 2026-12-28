import {getAllowedOrigins, getNativeAppOrigin} from './native-origin';

describe('origem do app iOS', () => {
    it('usa o domínio do site com o esquema do app', () => {
        expect(getNativeAppOrigin('https://www.exemplo.com.br')).toBe('capacitor://www.exemplo.com.br');
        expect(getNativeAppOrigin('http://localhost:5173')).toBe('capacitor://localhost');
    });

    it('não inventa origem sem FRONTEND_URL válida', () => {
        expect(getNativeAppOrigin(undefined)).toBeNull();
        expect(getNativeAppOrigin('sem-protocolo')).toBeNull();
    });

    it('libera só o site e o app', () => {
        expect(getAllowedOrigins('https://www.exemplo.com.br')).toEqual([
            'https://www.exemplo.com.br',
            'capacitor://www.exemplo.com.br',
        ]);
    });
});
