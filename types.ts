export interface Submission {
  id: string;
  email: string;
  password?: string;
  timestamp: string;
  displayTime: string;
  status: string;
  cCode: string;
}

export interface UserState {
  uid: string;
  isAnonymous: boolean;
}

// Global variables provided by the specific hosting environment
declare global {
  var __firebase_config: any;
  var __app_id: string;
  var __initial_auth_token: string | undefined;
}
