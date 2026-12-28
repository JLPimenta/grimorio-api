import { IsString, IsEmail, MaxLength, Matches } from 'class-validator';
import { NAME_MAX_LENGTH, PASSWORD_PATTERN, VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class RegisterDto {
    @IsString({ message: M.name })
    @MaxLength(NAME_MAX_LENGTH, { message: M.nameTooLong })
    name: string;

    @IsEmail({}, { message: M.email })
    email: string;

    @IsString({ message: M.password })
    @Matches(PASSWORD_PATTERN, { message: M.password })
    password: string;

    @IsString({ message: M.captcha })
    captchaToken: string;
}
