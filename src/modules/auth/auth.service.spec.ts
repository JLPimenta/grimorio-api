import * as bcrypt from 'bcrypt';
import {UnauthorizedException} from '@nestjs/common';
import {JwtService} from '@nestjs/jwt';
import {AuthService} from './auth.service';
import {JwtPayload, JwtStrategy} from './strategies/jwt.strategy';
import {UserService} from '../user/user.service';
import {NewUserRecord, UserRecord} from '../../database/schema';

const EMAIL = 'vitima@example.com';
const PASSWORD = 'Senha-do-Teste-1';

/** Repositório em memória: exercita os services sem banco. */
class InMemoryUsers {
    rows = new Map<string, UserRecord>();

    private find(match: (u: UserRecord) => boolean) {
        return [...this.rows.values()].find(match) ?? null;
    }

    async findById(id: string) { return this.rows.get(id) ?? null; }
    async findByEmail(email: string) { return this.find(u => u.email === email.toLowerCase()); }
    async findByGoogleId(googleId: string) { return this.find(u => u.googleId === googleId); }
    async findByPasswordResetToken(token: string) { return this.find(u => u.passwordResetToken === token); }

    async create(data: NewUserRecord) {
        const row = {
            id: `u${this.rows.size + 1}`, passwordHash: null, googleId: null, avatarUrl: null,
            emailVerified: false, tokenVersion: 0, preferences: {}, emailConfirmToken: null,
            passwordResetToken: null, passwordResetExpiry: null, createdAt: new Date(), updatedAt: new Date(),
            ...data,
        } as UserRecord;
        this.rows.set(row.id, row);
        return row;
    }

    async update(id: string, patch: Partial<NewUserRecord>) {
        const row = {...this.rows.get(id)!, ...patch} as UserRecord;
        this.rows.set(id, row);
        return row;
    }
}

describe('AuthService', () => {
    let repo: InMemoryUsers;
    let users: UserService;
    let auth: AuthService;
    let session: (token: string) => Promise<UserRecord>;
    let google: Record<string, unknown>;
    const jwt = new JwtService({secret: 'segredo-de-teste'});
    const mail = {
        sendEmailConfirmation: jest.fn().mockResolvedValue(undefined),
        sendAccountExists: jest.fn().mockResolvedValue(undefined),
        sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    };

    beforeEach(() => {
        jest.clearAllMocks();
        repo = new InMemoryUsers();
        users = new UserService(repo as never, {} as never);
        const config = {get: () => 'x', getOrThrow: () => 'segredo-de-teste'};
        auth = new AuthService(users, jwt, mail as never, config as never);
        jest.spyOn(auth, 'validateCaptcha').mockResolvedValue(undefined);

        google = {sub: 'g1', email: EMAIL, email_verified: true, name: 'Dona', nonce: 'n'};
        (auth as unknown as { googleClient: unknown }).googleClient = {
            verifyIdToken: async () => ({getPayload: () => google}),
        };

        const strategy = new JwtStrategy(config as never, users);
        session = token => strategy.validate(jwt.verify<JwtPayload>(token));
    });

    const register = (email = EMAIL) =>
        auth.register({name: 'Alguém', email, password: PASSWORD, captchaToken: 'c'});
    const login = () => auth.login({email: EMAIL, password: PASSWORD, captchaToken: 'c'});
    /** Sessão aberta antes de o login exigir email confirmado. */
    const legacySession = () => ({token: jwt.sign({sub: 'u1', email: EMAIL})});
    const loginWithGoogle = () => auth.loginWithGoogle('credencial', true, 'n');

    describe('cadastro', () => {
        it('responde igual para email novo e já cadastrado, sem abrir sessão', async () => {
            const first = await register();
            const second = await register(EMAIL.toUpperCase());

            expect(second).toEqual(first);
            expect(Object.keys(first)).toEqual(['message']);
            expect(repo.rows.size).toBe(1);
            expect(mail.sendEmailConfirmation).toHaveBeenCalledTimes(1);
            expect(mail.sendAccountExists).toHaveBeenCalledWith(EMAIL);
        });

        it('não altera a conta existente', async () => {
            await register();
            const before = {...repo.rows.get('u1')!};
            await auth.register({name: 'Outro', email: EMAIL, password: 'Outra-Senha-9', captchaToken: 'c'});
            expect(repo.rows.get('u1')).toEqual(before);
        });

        it('trata como já cadastrado o perdedor de dois cadastros simultâneos', async () => {
            const normal = await register('outra@example.com');
            jest.spyOn(repo, 'create').mockRejectedValue(Object.assign(new Error('dup'), {cause: {code: '23505'}}));
            await expect(register()).resolves.toEqual(normal);
        });

        it('não esconde outros erros do banco', async () => {
            jest.spyOn(repo, 'create').mockRejectedValue(new Error('banco fora'));
            await expect(register()).rejects.toThrow('banco fora');
        });
    });

    describe('login com senha', () => {
        const failure = (p: Promise<unknown>) => p.then(() => null, (e: Error) => e.message);

        it('dá o mesmo erro sem conta, com senha errada e sem confirmação', async () => {
            const noAccount = await failure(login());
            await register();
            const unconfirmed = await failure(login());
            const wrong = await failure(auth.login({email: EMAIL, password: 'errada', captchaToken: 'c'}));

            expect(noAccount).toContain('não confirmado');
            expect(unconfirmed).toBe(noAccount);
            expect(wrong).toBe(noAccount);
        });

        it('compara a senha mesmo quando o email não tem conta', async () => {
            await expect(users.validatePassword(null, PASSWORD)).resolves.toBe(false);
        });

        it('entra depois de confirmar o email', async () => {
            await register();
            await repo.update('u1', {emailVerified: true});
            await expect(login().then(r => session(r.token))).resolves.toMatchObject({id: 'u1'});
        });

        it('redefinir a senha confirma o email e libera o acesso', async () => {
            await register();
            await repo.update('u1', {passwordResetToken: 't', passwordResetExpiry: new Date(Date.now() + 60_000)});
            await auth.resetPassword('t', PASSWORD);

            await expect(login()).resolves.toBeDefined();
            expect(repo.rows.get('u1')!.emailConfirmToken).toBeNull();
        });
    });

    describe('login com Google', () => {
        it('derruba senha e sessão de quem cadastrou o email sem confirmá-lo', async () => {
            await register();
            const intruder = legacySession();
            await expect(session(intruder.token)).resolves.toMatchObject({id: 'u1'});

            const owner = await loginWithGoogle();

            await expect(login()).rejects.toBeInstanceOf(UnauthorizedException);
            await expect(session(intruder.token)).rejects.toBeInstanceOf(UnauthorizedException);
            await expect(session(owner.token)).resolves.toMatchObject({id: 'u1', emailVerified: true});
        });

        it('faz o mesmo numa conta já vinculada antes desta correção', async () => {
            await register();
            const intruder = legacySession();
            await repo.update('u1', {googleId: 'g1'});

            const owner = await loginWithGoogle();

            await expect(session(intruder.token)).rejects.toBeInstanceOf(UnauthorizedException);
            await expect(session(owner.token)).resolves.toMatchObject({passwordHash: null});
        });

        it('mantém senha e sessões quando o email já estava confirmado', async () => {
            await register();
            await repo.update('u1', {emailVerified: true});
            const before = await login();

            await loginWithGoogle();

            await expect(login()).resolves.toBeDefined();
            await expect(session(before.token)).resolves.toMatchObject({googleId: 'g1'});
        });

        it('não vincula por email que o Google não verificou', async () => {
            await register();
            google.email_verified = false;
            await expect(loginWithGoogle()).rejects.toBeInstanceOf(UnauthorizedException);
            expect(repo.rows.get('u1')!.googleId).toBeNull();
        });
    });

    describe('sessões', () => {
        it('aceita tokens emitidos antes de existir a versão', async () => {
            await register();
            await expect(session(jwt.sign({sub: 'u1', email: EMAIL}))).resolves.toMatchObject({id: 'u1'});
        });

        it('redefinir a senha por email encerra as sessões abertas', async () => {
            await register();
            const old = legacySession();
            await repo.update('u1', {passwordResetToken: 't', passwordResetExpiry: new Date(Date.now() + 60_000)});

            await auth.resetPassword('t', 'Nova-Senha-22');

            await expect(session(old.token)).rejects.toBeInstanceOf(UnauthorizedException);
            await expect(bcrypt.compare('Nova-Senha-22', repo.rows.get('u1')!.passwordHash!)).resolves.toBe(true);
        });
    });
});
