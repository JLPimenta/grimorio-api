import { IsEmail, IsString } from 'class-validator';
import { VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class LoginDto {
    @IsEmail({}, { message: M.email })
    email: string;

    @IsString({ message: M.passwordRequired })
    password: string;

    @IsString({ message: M.captcha })
    captchaToken: string;
}
