/**
 * Regras e mensagens das validações de conta, em um lugar só.
 * O frontend repete a regra da senha em src/utils/accountValidation.ts: mude os dois juntos.
 */
export const NAME_MAX_LENGTH = 255;
export const AVATAR_URL_MAX_LENGTH = 500;

export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

export const VALIDATION_MESSAGES = {
    email: 'Informe um email válido.',
    password:
        'A senha deve ter pelo menos 8 caracteres, com letra maiúscula, letra minúscula, número e um destes caracteres especiais: @ $ ! % * ? &. ' +
        'Outros símbolos, espaços e acentos não são aceitos.',
    passwordRequired: 'Informe a senha.',
    currentPasswordRequired: 'Informe a senha atual.',
    name: 'Informe um nome válido.',
    nameTooLong: `O nome deve ter no máximo ${NAME_MAX_LENGTH} caracteres.`,
    avatarUrl: 'Informe um endereço de imagem válido.',
    avatarUrlTooLong: `O endereço da imagem deve ter no máximo ${AVATAR_URL_MAX_LENGTH} caracteres.`,
    captcha: 'Confirme que você não é um robô.',
    token: 'Token inválido.',
    googleCredential: 'Credencial do Google inválida.',
    googleTerms: 'Informe se os Termos de Uso foram aceitos.',
    googleNonce: 'Código de verificação do Google inválido.',
    autoSave: 'A preferência de salvamento automático é inválida.',
    theme: 'O tema escolhido é inválido.',
    characterName: 'O nome do personagem é obrigatório.',
    characterNameTooLong: `O nome do personagem deve ter no máximo ${NAME_MAX_LENGTH} caracteres.`,
    system: 'O sistema escolhido é inválido.',
} as const;
