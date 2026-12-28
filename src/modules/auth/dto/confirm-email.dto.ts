import { IsString } from 'class-validator';
import { VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class ConfirmEmailDto {
    @IsString({ message: M.token })
    token: string;
}
