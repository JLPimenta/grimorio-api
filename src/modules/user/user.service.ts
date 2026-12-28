import {
    forwardRef,
    Inject,
    Injectable,
    NotFoundException,
    UnauthorizedException
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import {randomBytes} from 'crypto';
import {UserRepository} from './user.repository';
import {UpdateUserDto} from './dto/update-user.dto';
import {ChangePasswordDto} from './dto/change-password.dto';
import {NewUserRecord, UserRecord} from '../../database/schema';
import {CharacterService} from "../character/character.service";

const SALT_ROUNDS = 12;
const dummyHash = bcrypt.hash(randomBytes(16).toString('hex'), SALT_ROUNDS);

/** Violação de UNIQUE no Postgres (o drizzle guarda o erro original em `cause`). */
function isUniqueViolation(err: unknown): boolean {
    const e = err as { code?: string; cause?: { code?: string } } | null;
    return (e?.cause?.code ?? e?.code) === '23505';
}

@Injectable()
export class UserService {
    constructor(
        private readonly repo: UserRepository,
        @Inject(forwardRef(() => CharacterService))
        private readonly characterService: CharacterService) {
    }

    toPublic(user: UserRecord) {
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl,
            emailVerified: user.emailVerified,
            preferences: user.preferences,
            createdAt: user.createdAt,
        };
    }

    async findById(id: string): Promise<UserRecord> {
        const user = await this.repo.findById(id);
        if (!user) throw new NotFoundException('Usuário não encontrado');
        return user;
    }

    async findByEmail(email: string): Promise<UserRecord | null> {
        return this.repo.findByEmail(email);
    }

    async findByGoogleId(googleId: string): Promise<UserRecord | null> {
        return this.repo.findByGoogleId(googleId);
    }

    /**
     * Cria a conta, ou devolve null se o email já tiver uma.
     * O hash roda nos dois casos: sem ele, o tempo de resposta revelaria
     * quais emails estão cadastrados.
     */
    async createWithPassword(name: string, email: string, password: string, emailConfirmToken: string): Promise<UserRecord | null> {
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        if (await this.repo.findByEmail(email)) return null;

        try {
            return await this.repo.create({
                name,
                email: email.toLowerCase(),
                passwordHash,
                emailVerified: false,
                emailConfirmToken,
            });
        } catch (err) {
            // Dois cadastros simultâneos com o mesmo email: o segundo cai aqui.
            if (isUniqueViolation(err)) return null;
            throw err;
        }
    }

    async createWithGoogle(name: string, email: string, googleId: string, avatarUrl?: string): Promise<UserRecord> {
        return this.repo.create({
            name,
            email: email.toLowerCase(),
            googleId,
            avatarUrl,
            emailVerified: true,    // Google já verificou o email
        });
    }

    /** Sem conta ou sem senha, compara com um hash fictício para manter o tempo de resposta. */
    async validatePassword(user: UserRecord | null, password: string): Promise<boolean> {
        const matches = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash);
        return matches && !!user?.passwordHash;
    }

    async updateProfile(id: string, dto: UpdateUserDto): Promise<UserRecord> {
        await this.findById(id);
        return this.repo.update(id, dto);
    }

    async changePassword(id: string, dto: ChangePasswordDto): Promise<void> {
        const user = await this.findById(id);

        const valid = await this.validatePassword(user, dto.currentPassword);
        if (!valid) throw new UnauthorizedException('Senha atual incorreta');

        const passwordHash = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);
        await this.repo.update(id, {passwordHash});
    }

    async updatePreferences(id: string, dto: any): Promise<UserRecord> {
        const user = await this.findById(id);

        const currentPreferences = typeof user.preferences === 'object' && user.preferences !== null
            ? user.preferences
            : {};

        const updatedPreferences = { ...currentPreferences };
        for (const [key, value] of Object.entries(dto)) {
            if (value !== undefined) {
                updatedPreferences[key] = value;
            }
        }

        return this.repo.update(id, { preferences: updatedPreferences });
    }

    async confirmEmail(token: string): Promise<void> {
        const user = await this.repo.findByEmailConfirmToken(token);
        if (!user) throw new NotFoundException('Token inválido ou expirado');

        await this.repo.update(user.id, {
            emailVerified: true,
            emailConfirmToken: null,
        });
    }

    async updateEmailConfirmToken(id: string, token: string): Promise<void> {
        await this.repo.update(id, {
            emailConfirmToken: token,
        });
    }

    async setPasswordResetToken(email: string, token: string, expiry: Date): Promise<UserRecord | null> {
        const user = await this.repo.findByEmail(email);
        if (!user) return null;   // Não revela se email existe

        await this.repo.update(user.id, {
            passwordResetToken: token,
            passwordResetExpiry: expiry,
        });

        return user;
    }

    async resetPassword(token: string, newPassword: string): Promise<void> {
        const user = await this.repo.findByPasswordResetToken(token);

        if (!user) {
            throw new NotFoundException('Token inválido ou expirado');
        }

        if (user.passwordResetExpiry && user.passwordResetExpiry < new Date()) {
            throw new UnauthorizedException('Token expirado');
        }

        const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

        await this.repo.update(user.id, {
            passwordHash,
            passwordResetToken: null,
            passwordResetExpiry: null,
            // O link chegou pela caixa de entrada: isso também confirma o email.
            emailVerified: true,
            emailConfirmToken: null,
            // Quem recupera a conta por email derruba as sessões de terceiros.
            tokenVersion: user.tokenVersion + 1,
        });
    }

    async deleteAccount(id: string): Promise<void> {
        await Promise.all([
            this.findById(id),
            this.characterService.removeAllByUser(id),
            this.repo.delete(id)
        ])
    }

    async linkGoogleAccount(user: UserRecord, googleId: string, avatarUrl?: string): Promise<UserRecord> {
        return this.repo.update(user.id, {googleId, avatarUrl, ...this.claimUnverified(user)});
    }

    /** Conta já vinculada ao Google, mas que nunca teve o email confirmado. */
    async claimUnverifiedAccount(user: UserRecord): Promise<UserRecord> {
        return this.repo.update(user.id, this.claimUnverified(user));
    }

    /**
     * Sem confirmação de email, a senha da conta pode ser de outra pessoa que
     * se cadastrou com este endereço. Quando o Google prova quem é o dono,
     * essa senha, os links pendentes e as sessões abertas deixam de valer.
     */
    private claimUnverified(user: UserRecord): Partial<NewUserRecord> {
        if (user.emailVerified) return {};
        return {
            emailVerified: true,
            passwordHash: null,
            emailConfirmToken: null,
            passwordResetToken: null,
            passwordResetExpiry: null,
            tokenVersion: user.tokenVersion + 1,
        };
    }
}