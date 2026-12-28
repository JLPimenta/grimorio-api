import { IsString, IsOptional, MaxLength } from 'class-validator';
import { AVATAR_URL_MAX_LENGTH, NAME_MAX_LENGTH, VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class UpdateUserDto {
    @IsString({ message: M.name })
    @IsOptional()
    @MaxLength(NAME_MAX_LENGTH, { message: M.nameTooLong })
    name?: string;

    @IsString({ message: M.avatarUrl })
    @IsOptional()
    @MaxLength(AVATAR_URL_MAX_LENGTH, { message: M.avatarUrlTooLong })
    avatarUrl?: string;
}
