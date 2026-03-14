import api from '@/src/constants/api';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  facebookUrl?: string;
  createdAt?: string;
}

export interface UpdateProfileData {
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
  facebookUrl?: string;
}

const userService = {
  getProfile: async (): Promise<UserProfile> => {
    const res = await api.get('/users/profile');
    return res.data;
  },

  updateProfile: async (data: UpdateProfileData): Promise<UserProfile> => {
    const res = await api.patch('/users/profile', data);
    return res.data;
  },
};

export default userService;
