export interface IDecodedToken {
    id: string;
    email: string;
    username?: string;
    tokenVersion?: number;
    iat: number;  
    exp: number;  
}
