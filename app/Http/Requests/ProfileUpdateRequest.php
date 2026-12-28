<?php

namespace App\Http\Requests;

use App\Models\User;
use App\Services\SmsService;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProfileUpdateRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $merge = [];

        if ($this->has('phone')) {
            $merge['phone'] = SmsService::normalizeLocalBdPhone($this->input('phone'));
        }

        if ($this->has('username')) {
            $rawUsername = trim((string) $this->input('username', ''));
            $merge['username'] = $rawUsername !== '' ? ltrim($rawUsername, '@') : null;
        }

        if (! empty($merge)) {
            $this->merge($merge);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($this->user()->id),
            ],
            'username' => [
                'sometimes',
                'nullable',
                'string',
                'alpha_dash',
                'max:50',
                Rule::unique(User::class)->ignore($this->user()->id),
            ],
            'phone' => [
                'sometimes',
                'nullable',
                'string',
                'regex:/^01[3-9]\d{8}$/',
                Rule::unique(User::class, 'phone')->ignore($this->user()->id),
            ],
            'bio' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'district' => ['sometimes', 'nullable', 'string', 'max:100'],
            'address' => ['sometimes', 'nullable', 'string', 'max:255'],
            'designation' => ['sometimes', 'nullable', 'string', 'max:120'],
            'organization' => ['sometimes', 'nullable', 'string', 'max:150'],
            'gender' => ['sometimes', 'nullable', Rule::in(['male', 'female', 'other', 'prefer_not_to_say'])],
            'date_of_birth' => ['sometimes', 'nullable', 'date', 'before:today', 'after:1920-01-01'],
            'social_links' => ['sometimes', 'nullable', 'array'],
            'social_links.facebook' => ['nullable', 'string', 'max:255', 'regex:/^(https?:\/\/)?[^\s]+$/i'],
            'social_links.whatsapp' => ['nullable', 'string', 'max:50'],
            'social_links.website' => ['nullable', 'string', 'max:255', 'regex:/^(https?:\/\/)?[^\s]+$/i'],
            'social_links.youtube' => ['nullable', 'string', 'max:255', 'regex:/^(https?:\/\/)?[^\s]+$/i'],
            'social_links.instagram' => ['nullable', 'string', 'max:255', 'regex:/^(https?:\/\/)?[^\s]+$/i'],
            'social_links.linkedin' => ['nullable', 'string', 'max:255', 'regex:/^(https?:\/\/)?[^\s]+$/i'],
            'social_links.behance' => ['nullable', 'string', 'max:255', 'regex:/^(https?:\/\/)?[^\s]+$/i'],
            'avatar' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'phone.regex' => 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
            'phone.unique' => 'এই মোবাইল নম্বরটি ইতিমধ্যে অন্য অ্যাকাউন্টে যুক্ত আছে।',
            'username.alpha_dash' => 'ইউজারনেমে শুধু ইংরেজি অক্ষর, সংখ্যা, ড্যাশ (-) ও আন্ডারস্কোর (_) ব্যবহার করা যাবে।',
            'username.unique' => 'এই ইউজারনেমটি ইতিমধ্যে ব্যবহৃত হয়েছে।',
            'email.unique' => 'এই ইমেইলটি ইতিমধ্যে অন্য অ্যাকাউন্টে ব্যবহৃত হয়েছে।',
            'date_of_birth.before' => 'সঠিক জন্মতারিখ নির্বাচন করুন।',
        ];
    }
}
