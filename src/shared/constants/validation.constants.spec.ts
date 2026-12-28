import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ChangePasswordDto } from '../../modules/user/dto/change-password.dto';
import { UpdateUserDto } from '../../modules/user/dto/update-user.dto';
import { CreateCharacterDto } from '../../modules/character/dto/create-character.dto';
import { ConfirmEmailDto } from '../../modules/auth/dto/confirm-email.dto';
import { ForgotPasswordDto } from '../../modules/auth/dto/forgot-password.dto';
import { GoogleAuthDto } from '../../modules/auth/dto/google-auth.dto';
import { LoginDto } from '../../modules/auth/dto/login.dto';
import { RegisterDto } from '../../modules/auth/dto/register.dto';
import { ResendConfirmationDto } from '../../modules/auth/dto/resend-confirmation.dto';
import { ResetPasswordDto } from '../../modules/auth/dto/reset-password.dto';
import { UpdatePreferencesDto } from '../../modules/auth/dto/update-preferences.dto';
import { PASSWORD_PATTERN, VALIDATION_MESSAGES as M } from './validation.constants';

async function messages<T extends object>(dto: new () => T, body: object): Promise<string[]> {
    const errors = await validate(plainToInstance(dto, body));
    return errors.flatMap(e => Object.values(e.constraints ?? {}));
}

const validRegister = { name: 'João', email: 'joao@exemplo.com', password: 'Abc1234!', captchaToken: 'token' };

describe('mensagens de validação', () => {
    it('reproduz o erro relatado: email e senha inválidos no cadastro, em português', async () => {
        const result = await messages(RegisterDto, { ...validRegister, email: 'teste@123', password: 'Abc12345' });
        expect(result).toEqual(expect.arrayContaining([M.email, M.password]));
        expect(result).toHaveLength(2);
    });

    it('senha curta gera uma mensagem só', async () => {
        expect(await messages(RegisterDto, { ...validRegister, password: 'Ab1!' })).toEqual([M.password]);
    });

    it('cadastro válido passa', async () => {
        expect(await messages(RegisterDto, validRegister)).toEqual([]);
    });

    it('email acima de 254 caracteres é recusado pelo @IsEmail, dentro do limite da coluna (255)', async () => {
        const email = `${'a'.repeat(64)}@${'b'.repeat(60)}.${'c'.repeat(60)}.${'d'.repeat(60)}.${'e'.repeat(10)}.com`;
        expect(email.length).toBeGreaterThan(254);
        expect(await messages(RegisterDto, { ...validRegister, email })).toEqual([M.email]);
    });

    it('nome respeita o limite de 255 caracteres da coluna', async () => {
        expect(await messages(RegisterDto, { ...validRegister, name: 'x'.repeat(256) })).toEqual([M.nameTooLong]);
    });

    it.each<[string, new () => object, object]>([
        ['RegisterDto', RegisterDto, {}],
        ['LoginDto', LoginDto, {}],
        ['ForgotPasswordDto', ForgotPasswordDto, {}],
        ['ResendConfirmationDto', ResendConfirmationDto, {}],
        ['ResetPasswordDto', ResetPasswordDto, {}],
        ['ConfirmEmailDto', ConfirmEmailDto, {}],
        ['GoogleAuthDto', GoogleAuthDto, {}],
        ['UpdatePreferencesDto', UpdatePreferencesDto, { autoSave: 'x', theme: 'x' }],
        ['ChangePasswordDto', ChangePasswordDto, {}],
        ['UpdateUserDto', UpdateUserDto, { name: 1, avatarUrl: 1 }],
        ['CreateCharacterDto', CreateCharacterDto, { system: 'x' }],
    ])('%s não usa as mensagens padrão em inglês', async (_name, dto, body) => {
        const result = await messages(dto, body);
        const known = Object.values(M) as string[];
        expect(result.length).toBeGreaterThan(0);
        for (const message of result) expect(known).toContain(message);
    });
});

describe('regra da senha', () => {
    it.each(['Abc1234!', 'Abc1234@', 'Abc1234$', 'Abc1234%', 'Abc1234*', 'Abc1234?', 'Abc1234&'])('aceita %s', password => {
        expect(PASSWORD_PATTERN.test(password)).toBe(true);
    });

    it.each(['Abc12345', 'abc1234!', 'ABC1234!', 'Abcdefg!', 'Ab1!', 'Abc1234#', 'Abc 1234!', 'Ação1234!'])('recusa %s', password => {
        expect(PASSWORD_PATTERN.test(password)).toBe(false);
    });
});
