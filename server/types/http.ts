export type ApiFieldError = {
  field: string;
  message: string;
};

export type ApiSuccess<T> = {
  status: number;
  success: true;
  data: T;
  message: string;
};

export type ApiFailure = {
  status: number;
  success: false;
  errors: ApiFieldError[];
  message: string;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
