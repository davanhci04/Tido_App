import api from '@/src/constants/api';

export interface CreateContactRequestDto {
  answer: string;
}

export interface ContactRequest {
  id: string;
  postId: string;
  requesterId: string;
  ownerId: string;
  answer: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
}

const contactRequestService = {
  createRequest: async (postId: string, dto: CreateContactRequestDto): Promise<ContactRequest> => {
    const res = await api.post(`/contacts/${postId}`, dto);
    return res.data; // Assumes interceptor unwrap logic {statusCode, message, data: T}
  },

  getMyRequests: async (status?: string): Promise<ContactRequest[]> => {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    const res = await api.get(`/contacts/requests?${params.toString()}`);
    return res.data;
  },

  updateStatus: async (requestId: string, status: 'ACCEPTED' | 'REJECTED'): Promise<ContactRequest & { conversationId?: string }> => {
    const res = await api.patch(`/contacts/${requestId}`, { status });
    return res.data;
  }
};

export default contactRequestService;
