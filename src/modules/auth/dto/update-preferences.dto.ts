import { IsOptional, IsBoolean, IsIn } from 'class-validator';
import { VALIDATION_MESSAGES as M } from '../../../shared/constants/validation.constants';

export class UpdatePreferencesDto {
  @IsOptional()
  @IsBoolean({ message: M.autoSave })
  autoSave?: boolean;

  @IsOptional()
  @IsIn(['light', 'dark', 'system'], { message: M.theme })
  theme?: string;
}
