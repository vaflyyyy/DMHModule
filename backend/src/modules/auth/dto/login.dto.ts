import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Укажите корректный email.' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'Пароль должен содержать не менее 6 символов.' })
  password: string;
}
