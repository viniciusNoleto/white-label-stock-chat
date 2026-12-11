import 'server-only';

import { NextResponse } from 'next/server';
import type { ApiMessage } from '@/shared/types/api';

export function msg(pt: string, es: string, en: string): ApiMessage {
  return { 'pt-br': pt, 'es-mx': es, 'en-us': en };
}

export function jsonOk<T>(data: T, message: ApiMessage, status = 200) {
  return NextResponse.json({ success: true, message, data }, { status });
}

export function jsonError(message: ApiMessage, status = 400, headers?: HeadersInit) {
  return NextResponse.json({ success: false, message, data: null }, { status, headers });
}

export const MESSAGES = {
  unauthorized: msg('Você precisa entrar para continuar.', 'Debes iniciar sesión para continuar.', 'You need to sign in to continue.'),
  forbidden: msg('Você não tem permissão para esta ação.', 'No tienes permiso para esta acción.', 'You do not have permission for this action.'),
  notFound: msg('Registro não encontrado.', 'Registro no encontrado.', 'Record not found.'),
  serverError: msg('Erro inesperado. Tente novamente.', 'Error inesperado. Inténtalo de nuevo.', 'Unexpected error. Please try again.'),
  invalidPayload: msg('Dados inválidos.', 'Datos inválidos.', 'Invalid data.'),
  tooManyRequests: msg('Muitas tentativas. Aguarde um pouco e tente novamente.', 'Demasiados intentos. Espera un momento e inténtalo de nuevo.', 'Too many attempts. Please wait a moment and try again.'),
  conflict: msg('Já existe um registro com esses dados.', 'Ya existe un registro con estos datos.', 'A record with this data already exists.'),
  operationOk: msg('Operação realizada com sucesso.', 'Operación realizada con éxito.', 'Operation completed successfully.'),
};

export function parseRouteId(id: string): number | null {
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}
