import { IsEmail } from 'class-validator';
import { VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class ForgotPasswordDto {
    @IsEmail({}, { message: M.email })
    email: string;
}
