import {IsIn, IsNotEmpty, IsOptional, IsString, MaxLength} from 'class-validator';
import {NAME_MAX_LENGTH, VALIDATION_MESSAGES as M} from '../../../shared/constants/validation.constants';
import {SYSTEM_IDS} from '../systems/system.types';

export class CreateCharacterDto {
    @IsString({message: M.characterName})
    @IsNotEmpty({message: M.characterName})
    @MaxLength(NAME_MAX_LENGTH, {message: M.characterNameTooLong})
    name: string;

    /**
     * Opcional por compatibilidade com clientes antigos (default: dnd5_5e).
     * IsIn aceita todos os ids conhecidos; o service rejeita os que ainda
     * não estão registrados.
     */
    @IsOptional()
    @IsIn(SYSTEM_IDS as unknown as string[], {message: M.system})
    system?: string;
}
