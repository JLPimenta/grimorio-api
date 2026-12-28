import {AuthController} from './auth.controller';

const FRONTEND_URL = 'https://www.exemplo.com.br';

describe('AuthController: entrega da sessão', () => {
    const result = {user: {id: 'u1'}, token: 'jwt'};
    const authService = {
        login: jest.fn().mockResolvedValue(result),
        loginWithGoogle: jest.fn().mockResolvedValue(result),
    };
    const cookies = {setAuthCookies: jest.fn()};
    const config = {get: () => FRONTEND_URL};
    const controller = new AuthController(authService as any, {} as any, cookies as any, config as any);
    const res = {} as any;
    const from = (origin?: string) => ({headers: {origin}}) as any;

    const logins: [string, (req: any) => Promise<unknown>][] = [
        ['email e senha', req => controller.login({} as any, req, res)],
        ['Google', req => controller.loginWithGoogle({credential: 'c'} as any, req, res)],
    ];

    beforeEach(() => cookies.setAuthCookies.mockClear());

    it.each(logins)('%s: o app iOS recebe o token e nenhum cookie', async (_, login) => {
        await expect(login(from('capacitor://www.exemplo.com.br'))).resolves.toEqual(result);
        expect(cookies.setAuthCookies).not.toHaveBeenCalled();
    });

    it.each(logins)('%s: o site recebe cookie e nunca o token', async (_, login) => {
        for (const origin of [FRONTEND_URL, 'capacitor://outro.com', undefined]) {
            await expect(login(from(origin))).resolves.toEqual({user: result.user});
        }
        expect(cookies.setAuthCookies).toHaveBeenCalledTimes(3);
    });
});
