import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class GoogleAuthDto {
    @IsString({ message: M.googleCredential })
    credential: string;

    @IsBoolean({ message: M.googleTerms })
    acceptTerms: boolean;

    @IsString({ message: M.googleNonce })
    @IsOptional()
    nonce?: string;
}
