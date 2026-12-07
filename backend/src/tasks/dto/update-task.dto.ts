import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { TaskStatus } from '../task-status.enum';
import { OptionalNotNull } from './optional-not-null.decorator';

export class UpdateTaskDto {
  @OptionalNotNull()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @OptionalNotNull()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @OptionalNotNull()
  @IsEnum(TaskStatus)
  status?: TaskStatus;
}
