import {Body, Controller, Delete, Get, HttpCode, HttpStatus, Post, Put, Patch, Req, Res, UseGuards} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import type {Response, Request} from 'express';
import {AuthCookieService} from './auth-cookie.service';
import {Throttle, ThrottlerGuard} from '@nestjs/throttler';
import {AuthService} from './auth.service';
import {UserService} from '../user/user.service';
import {JwtAuthGuard} from './guards/jwt-auth.guard';
import {RegisterDto} from './dto/register.dto';
import {LoginDto} from './dto/login.dto';
import {GoogleAuthDto} from './dto/google-auth.dto';
import {ForgotPasswordDto} from './dto/forgot-password.dto';
import {ResetPasswordDto} from './dto/reset-password.dto';
import {ConfirmEmailDto} from './dto/confirm-email.dto';
import {ResendConfirmationDto} from './dto/resend-confirmation.dto';
import {UpdateUserDto} from '../user/dto/update-user.dto';
import {ChangePasswordDto} from '../user/dto/change-password.dto';
import {UpdatePreferencesDto} from './dto/update-preferences.dto';
import {UserRecord} from '../../database/schema';
import {getNativeAppOrigin} from '../../shared/utils/native-origin';

interface AuthRequest extends Request {
    user: UserRecord;
}

@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly userService: UserService,
        private readonly authCookieService: AuthCookieService,
        private readonly config: ConfigService,
    ) {
    }

    /**
     * O site recebe a sessão em cookie HttpOnly. O app iOS não pode depender de
     * cookies, que o WebKit trata como de terceiros: ele recebe o token, guarda no
     * Keychain e o envia em `Authorization`.
     */
    private openSession(req: Request, res: Response, result: {user: unknown; token: string}) {
        const nativeOrigin = getNativeAppOrigin(this.config.get<string>('FRONTEND_URL'));
        if (nativeOrigin && req.headers.origin === nativeOrigin) return result;

        this.authCookieService.setAuthCookies(res, result.token);
        return {user: result.user};
    }

    @Post('register')
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    register(@Body() dto: RegisterDto) {
        return this.authService.register(dto);
    }

    @Post('login')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    async login(@Body() dto: LoginDto, @Req() req: Request, @Res({passthrough: true}) res: Response) {
        const result = await this.authService.login(dto);
        return this.openSession(req, res, result);
    }

    @Post('google')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    async loginWithGoogle(@Body() dto: GoogleAuthDto, @Req() req: Request, @Res({passthrough: true}) res: Response) {
        const result = await this.authService.loginWithGoogle(dto.credential, dto.acceptTerms, dto.nonce);
        return this.openSession(req, res, result);
    }

    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    logout(@Res({passthrough: true}) res: Response) {
        this.authCookieService.clearAuthCookies(res);
        return;
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
    getMe(@Req() req: AuthRequest) {
        return this.authService.getMe(req.user);
    }

    @Patch('preferences')
    @UseGuards(JwtAuthGuard)
    updatePreferences(
        @Req() req: AuthRequest,
        @Body() dto: UpdatePreferencesDto,
    ) {
        return this.userService
            .updatePreferences(req.user.id, dto)
            .then(user => this.userService.toPublic(user));
    }

    @Post('confirm-email')
    @HttpCode(HttpStatus.OK)
    confirmEmail(@Body() dto: ConfirmEmailDto) {
        return this.authService.confirmEmail(dto.token);
    }

    @Post('forgot-password')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 3, ttl: 60000 } })
    forgotPassword(@Body() dto: ForgotPasswordDto) {
        return this.authService.forgotPassword(dto.email);
    }

    @Post('reset-password')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 3, ttl: 60000 } })
    resetPassword(@Body() dto: ResetPasswordDto) {
        return this.authService.resetPassword(dto.token, dto.newPassword);
    }

    @Post('resend-confirmation')
    @HttpCode(HttpStatus.OK)
    @Throttle({ default: { limit: 1, ttl: 60000 } })
    resendConfirmation(@Body() dto: ResendConfirmationDto) {
        return this.authService.resendConfirmationEmail(dto.email);
    }

    @Put('profile')
    @UseGuards(JwtAuthGuard)
    updateProfile(
        @Req() req: AuthRequest,
        @Body() dto: UpdateUserDto,
    ) {
        return this.userService
            .updateProfile(req.user.id, dto)
            .then(user => this.userService.toPublic(user));
    }

    @Put('change-password')
    @UseGuards(JwtAuthGuard)
    @HttpCode(HttpStatus.OK)
    changePassword(
        @Req() req: AuthRequest,
        @Body() dto: ChangePasswordDto,
    ) {
        return this.userService.changePassword(req.user.id, dto);
    }

    @Delete('account')
    @UseGuards(JwtAuthGuard)
    @HttpCode(HttpStatus.NO_CONTENT)
    deleteAccount(@Req() req: AuthRequest) {
        return this.userService.deleteAccount(req.user.id);
    }
}