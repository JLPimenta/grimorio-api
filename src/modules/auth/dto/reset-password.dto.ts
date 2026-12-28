import { IsString, Matches } from 'class-validator';
import { PASSWORD_PATTERN, VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class ResetPasswordDto {
    @IsString({ message: M.token })
    token: string;

    @IsString({ message: M.password })
    @Matches(PASSWORD_PATTERN, { message: M.password })
    newPassword: string;
}
