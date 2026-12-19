<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class BangladeshDailyDataService
{
    /**
     * All 64 districts of Bangladesh with coordinates and divisions.
     *
     * @return array<int, array{slug: string, name: string, name_bn: string, division: string, division_bn: string, lat: float, lng: float}>
     */
    public function getDistricts(): array
    {
        return [
            ['slug' => 'dhaka', 'name' => 'Dhaka', 'name_bn' => 'ঢাকা', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.8103, 'lng' => 90.4125],
            ['slug' => 'faridpur', 'name' => 'Faridpur', 'name_bn' => 'ফরিদপুর', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.6070, 'lng' => 89.8429],
            ['slug' => 'gazipur', 'name' => 'Gazipur', 'name_bn' => 'গাজীপুর', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.9999, 'lng' => 90.4203],
            ['slug' => 'gopalganj', 'name' => 'Gopalganj', 'name_bn' => 'গোপালগঞ্জ', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.0051, 'lng' => 89.8266],
            ['slug' => 'kishoreganj', 'name' => 'Kishoreganj', 'name_bn' => 'কিশোরগঞ্জ', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 24.4449, 'lng' => 90.7766],
            ['slug' => 'madaripur', 'name' => 'Madaripur', 'name_bn' => 'মাদারীপুর', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.1641, 'lng' => 90.1897],
            ['slug' => 'manikganj', 'name' => 'Manikganj', 'name_bn' => 'মানিকগঞ্জ', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.8617, 'lng' => 90.0003],
            ['slug' => 'munshiganj', 'name' => 'Munshiganj', 'name_bn' => 'মুন্সিগঞ্জ', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.5422, 'lng' => 90.5305],
            ['slug' => 'narayanganj', 'name' => 'Narayanganj', 'name_bn' => 'নারায়ণগঞ্জ', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.6238, 'lng' => 90.5000],
            ['slug' => 'narsingdi', 'name' => 'Narsingdi', 'name_bn' => 'নরসিংদী', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.9322, 'lng' => 90.7154],
            ['slug' => 'rajbari', 'name' => 'Rajbari', 'name_bn' => 'রাজবাড়ী', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.7574, 'lng' => 89.6445],
            ['slug' => 'shariatpur', 'name' => 'Shariatpur', 'name_bn' => 'শরীয়তপুর', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 23.2423, 'lng' => 90.4348],
            ['slug' => 'tangail', 'name' => 'Tangail', 'name_bn' => 'টাঙ্গাইল', 'division' => 'Dhaka', 'division_bn' => 'ঢাকা', 'lat' => 24.2513, 'lng' => 89.9167],
            ['slug' => 'chattogram', 'name' => 'Chattogram', 'name_bn' => 'চট্টগ্রাম', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 22.3569, 'lng' => 91.7832],
            ['slug' => 'bandarban', 'name' => 'Bandarban', 'name_bn' => 'বান্দরবান', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 22.1953, 'lng' => 92.2184],
            ['slug' => 'brahmanbaria', 'name' => 'Brahmanbaria', 'name_bn' => 'ব্রাহ্মণবাড়িয়া', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 23.9571, 'lng' => 91.1119],
            ['slug' => 'chandpur', 'name' => 'Chandpur', 'name_bn' => 'চাঁদপুর', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 23.2333, 'lng' => 90.6713],
            ['slug' => 'comilla', 'name' => 'Cumilla', 'name_bn' => 'কুমিল্লা', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 23.4607, 'lng' => 91.1809],
            ['slug' => 'coxs-bazar', 'name' => "Cox's Bazar", 'name_bn' => 'কক্সবাজার', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 21.4272, 'lng' => 92.0058],
            ['slug' => 'feni', 'name' => 'Feni', 'name_bn' => 'ফেনী', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 23.0159, 'lng' => 91.3976],
            ['slug' => 'khagrachari', 'name' => 'Khagrachari', 'name_bn' => 'খাগড়াছড়ি', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 23.1193, 'lng' => 91.9847],
            ['slug' => 'lakshmipur', 'name' => 'Lakshmipur', 'name_bn' => 'লক্ষ্মীপুর', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 22.9425, 'lng' => 90.8412],
            ['slug' => 'noakhali', 'name' => 'Noakhali', 'name_bn' => 'নোয়াখালী', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 22.8696, 'lng' => 91.0994],
            ['slug' => 'rangamati', 'name' => 'Rangamati', 'name_bn' => 'রাঙ্গামাটি', 'division' => 'Chattogram', 'division_bn' => 'চট্টগ্রাম', 'lat' => 22.6533, 'lng' => 92.1753],
            ['slug' => 'rajshahi', 'name' => 'Rajshahi', 'name_bn' => 'রাজশাহী', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 24.3745, 'lng' => 88.6042],
            ['slug' => 'bogura', 'name' => 'Bogura', 'name_bn' => 'বগুড়া', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 24.8465, 'lng' => 89.3776],
            ['slug' => 'chapainawabganj', 'name' => 'Chapainawabganj', 'name_bn' => 'চাঁপাইনবাবগঞ্জ', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 24.5965, 'lng' => 88.2775],
            ['slug' => 'joypurhat', 'name' => 'Joypurhat', 'name_bn' => 'জয়পুরহাট', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 25.0968, 'lng' => 89.0227],
            ['slug' => 'naogaon', 'name' => 'Naogaon', 'name_bn' => 'নওগাঁ', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 24.7936, 'lng' => 88.9318],
            ['slug' => 'natore', 'name' => 'Natore', 'name_bn' => 'নাটোর', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 24.4206, 'lng' => 89.0003],
            ['slug' => 'pabna', 'name' => 'Pabna', 'name_bn' => 'পাবনা', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 24.0064, 'lng' => 89.2372],
            ['slug' => 'sirajganj', 'name' => 'Sirajganj', 'name_bn' => 'সিরাজগঞ্জ', 'division' => 'Rajshahi', 'division_bn' => 'রাজশাহী', 'lat' => 24.4534, 'lng' => 89.7007],
            ['slug' => 'khulna', 'name' => 'Khulna', 'name_bn' => 'খুলনা', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 22.8456, 'lng' => 89.5403],
            ['slug' => 'bagerhat', 'name' => 'Bagerhat', 'name_bn' => 'বাগেরহাট', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 22.6516, 'lng' => 89.7859],
            ['slug' => 'chuadanga', 'name' => 'Chuadanga', 'name_bn' => 'চুয়াডাঙ্গা', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 23.6402, 'lng' => 88.8418],
            ['slug' => 'jashore', 'name' => 'Jashore', 'name_bn' => 'যশোর', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 23.1634, 'lng' => 89.2182],
            ['slug' => 'jhenaidah', 'name' => 'Jhenaidah', 'name_bn' => 'ঝিনাইদহ', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 23.5450, 'lng' => 89.1726],
            ['slug' => 'kushtia', 'name' => 'Kushtia', 'name_bn' => 'কুষ্টিয়া', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 23.9013, 'lng' => 89.1205],
            ['slug' => 'magura', 'name' => 'Magura', 'name_bn' => 'মাগুরা', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 23.4873, 'lng' => 89.4199],
            ['slug' => 'meherpur', 'name' => 'Meherpur', 'name_bn' => 'মেহেরপুর', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 23.7622, 'lng' => 88.6318],
            ['slug' => 'narail', 'name' => 'Narail', 'name_bn' => 'নড়াইল', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 23.1725, 'lng' => 89.5127],
            ['slug' => 'satkhira', 'name' => 'Satkhira', 'name_bn' => 'সাতক্ষীরা', 'division' => 'Khulna', 'division_bn' => 'খুলনা', 'lat' => 22.7185, 'lng' => 89.0705],
            ['slug' => 'barishal', 'name' => 'Barishal', 'name_bn' => 'বরিশাল', 'division' => 'Barishal', 'division_bn' => 'বরিশাল', 'lat' => 22.7010, 'lng' => 90.3535],
            ['slug' => 'barguna', 'name' => 'Barguna', 'name_bn' => 'বরগুনা', 'division' => 'Barishal', 'division_bn' => 'বরিশাল', 'lat' => 22.1591, 'lng' => 90.1120],
            ['slug' => 'bhola', 'name' => 'Bhola', 'name_bn' => 'ভোলা', 'division' => 'Barishal', 'division_bn' => 'বরিশাল', 'lat' => 22.6859, 'lng' => 90.6482],
            ['slug' => 'jhalokati', 'name' => 'Jhalokati', 'name_bn' => 'ঝালকাঠি', 'division' => 'Barishal', 'division_bn' => 'বরিশাল', 'lat' => 22.6406, 'lng' => 90.1987],
            ['slug' => 'patuakhali', 'name' => 'Patuakhali', 'name_bn' => 'পটুয়াখালী', 'division' => 'Barishal', 'division_bn' => 'বরিশাল', 'lat' => 22.3596, 'lng' => 90.3299],
            ['slug' => 'pirojpur', 'name' => 'Pirojpur', 'name_bn' => 'পিরোজপুর', 'division' => 'Barishal', 'division_bn' => 'বরিশাল', 'lat' => 22.5841, 'lng' => 89.9720],
            ['slug' => 'sylhet', 'name' => 'Sylhet', 'name_bn' => 'সিলেট', 'division' => 'Sylhet', 'division_bn' => 'সিলেট', 'lat' => 24.8949, 'lng' => 91.8687],
            ['slug' => 'habiganj', 'name' => 'Habiganj', 'name_bn' => 'হবিগঞ্জ', 'division' => 'Sylhet', 'division_bn' => 'সিলেট', 'lat' => 24.3749, 'lng' => 91.4155],
            ['slug' => 'moulvibazar', 'name' => 'Moulvibazar', 'name_bn' => 'মৌলভীবাজার', 'division' => 'Sylhet', 'division_bn' => 'সিলেট', 'lat' => 24.4829, 'lng' => 91.7774],
            ['slug' => 'sunamganj', 'name' => 'Sunamganj', 'name_bn' => 'সুনামগঞ্জ', 'division' => 'Sylhet', 'division_bn' => 'সিলেট', 'lat' => 25.0658, 'lng' => 91.3950],
            ['slug' => 'rangpur', 'name' => 'Rangpur', 'name_bn' => 'রংপুর', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 25.7439, 'lng' => 89.2752],
            ['slug' => 'dinajpur', 'name' => 'Dinajpur', 'name_bn' => 'দিনাজপুর', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 25.6217, 'lng' => 88.6354],
            ['slug' => 'gaibandha', 'name' => 'Gaibandha', 'name_bn' => 'গাইবান্ধা', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 25.3288, 'lng' => 89.5281],
            ['slug' => 'kurigram', 'name' => 'Kurigram', 'name_bn' => 'কুড়িগ্রাম', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 25.8054, 'lng' => 89.6362],
            ['slug' => 'lalmonirhat', 'name' => 'Lalmonirhat', 'name_bn' => 'লালমনিরহাট', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 25.9923, 'lng' => 89.2847],
            ['slug' => 'nilphamari', 'name' => 'Nilphamari', 'name_bn' => 'নীলফামারী', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 25.9318, 'lng' => 88.8560],
            ['slug' => 'panchagarh', 'name' => 'Panchagarh', 'name_bn' => 'পঞ্চগড়', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 26.3411, 'lng' => 88.5542],
            ['slug' => 'thakurgaon', 'name' => 'Thakurgaon', 'name_bn' => 'ঠাকুরগাঁও', 'division' => 'Rangpur', 'division_bn' => 'রংপুর', 'lat' => 26.0337, 'lng' => 88.4617],
            ['slug' => 'mymensingh', 'name' => 'Mymensingh', 'name_bn' => 'ময়মনসিংহ', 'division' => 'Mymensingh', 'division_bn' => 'ময়মনসিংহ', 'lat' => 24.7471, 'lng' => 90.4203],
            ['slug' => 'jamalpur', 'name' => 'Jamalpur', 'name_bn' => 'জামালপুর', 'division' => 'Mymensingh', 'division_bn' => 'ময়মনসিংহ', 'lat' => 24.9375, 'lng' => 89.9378],
            ['slug' => 'netrokona', 'name' => 'Netrokona', 'name_bn' => 'নেত্রকোণা', 'division' => 'Mymensingh', 'division_bn' => 'ময়মনসিংহ', 'lat' => 24.8709, 'lng' => 90.7279],
            ['slug' => 'sherpur', 'name' => 'Sherpur', 'name_bn' => 'শেরপুর', 'division' => 'Mymensingh', 'division_bn' => 'ময়মনসিংহ', 'lat' => 25.0205, 'lng' => 90.0153],
        ];
    }

    /**
     * Find a district by slug (defaults to Dhaka).
     *
     * @return array{slug: string, name: string, name_bn: string, division: string, division_bn: string, lat: float, lng: float}
     */
    public function findDistrict(string $slug): array
    {
        $districts = $this->getDistricts();
        foreach ($districts as $district) {
            if ($district['slug'] === $slug) {
                return $district;
            }
        }

        return $districts[0];
    }

    /**
     * Build complete daily card dataset for a district and date.
     *
     * @return array<string, mixed>
     */
    public function getDailyBundle(string $districtSlug, string $day = 'today'): array
    {
        $district = $this->findDistrict($districtSlug);
        $date = Carbon::now('Asia/Dhaka');
        if ($day === 'tomorrow') {
            $date->addDay();
        }

        return [
            'district' => $district,
            'day' => $day,
            'dates' => $this->getCalendarDates($date),
            'prayerTimes' => $this->calculatePrayerTimes($district['lat'], $district['lng'], $date),
            'weather' => $this->getWeather($district),
            'divisionWeather' => $this->getDivisionWeather($date),
            'history' => $this->getOnThisDay($date),
        ];
    }

    /**
     * Convert Gregorian date to Bangla, English & Hijri strings.
     *
     * @return array{english_bn: string, english_en: string, bangla: string, hijri: string, weekday_bn: string}
     */
    public function getCalendarDates(Carbon $date): array
    {
        $bnMonths = [
            'বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন',
            'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র',
        ];
        $enMonthsBn = [
            1 => 'জানুয়ারি', 2 => 'ফেব্রুয়ারি', 3 => 'মার্চ', 4 => 'এপ্রিল', 5 => 'মে', 6 => 'জুন',
            7 => 'জুলাই', 8 => 'আগস্ট', 9 => 'সেপ্টেম্বর', 10 => 'অক্টোবর', 11 => 'নভেম্বর', 12 => 'ডিসেম্বর',
        ];
        $weekdaysBn = [
            'Sunday' => 'রবিবার', 'Monday' => 'সোমবার', 'Tuesday' => 'মঙ্গলবার',
            'Wednesday' => 'বুধবার', 'Thursday' => 'বৃহস্পতিবার', 'Friday' => 'শুক্রবার', 'Saturday' => 'শনিবার',
        ];

        $year = $date->year;
        $isLeap = ($year % 4 === 0 && $year % 100 !== 0) || ($year % 400 === 0);
        $boishakhStart = Carbon::create($year, 4, 14, 0, 0, 0, 'Asia/Dhaka');
        if ($date->lt($boishakhStart)) {
            $boishakhStart->subYear();
            $banglaYear = $year - 594;
        } else {
            $banglaYear = $year - 593;
        }
        $daysSince = (int) $boishakhStart->diffInDays($date);
        $monthLengths = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, $isLeap ? 30 : 29, 30];
        $mIdx = 0;
        while ($mIdx < 11 && $daysSince >= $monthLengths[$mIdx]) {
            $daysSince -= $monthLengths[$mIdx];
            $mIdx++;
        }
        $bnDay = $daysSince + 1;

        $hijri = $this->toHijri($date);

        return [
            'english_bn' => $this->toBanglaDigits((string) $date->day).' '.$enMonthsBn[$date->month].' '.$this->toBanglaDigits((string) $date->year),
            'english_en' => $date->format('d F Y'),
            'bangla' => $this->toBanglaDigits((string) $bnDay).' '.$bnMonths[$mIdx].' '.$this->toBanglaDigits((string) $banglaYear).' বঙ্গাব্দ',
            'hijri' => $hijri,
            'weekday_bn' => $weekdaysBn[$date->format('l')] ?? $date->format('l'),
        ];
    }

    /**
     * Algorithmic Islamic Foundation Bangladesh prayer time calculator for any coordinate.
     *
     * @return array<string, string>
     */
    public function calculatePrayerTimes(float $lat, float $lng, Carbon $date): array
    {
        $tz = 6.0;
        $dayOfYear = (int) $date->dayOfYear;
        $gamma = (2 * M_PI / 365.0) * ($dayOfYear - 1);

        $eqTime = 229.18 * (0.000075 + 0.001868 * cos($gamma) - 0.032077 * sin($gamma)
            - 0.014615 * cos(2 * $gamma) - 0.040849 * sin(2 * $gamma));

        $decl = 0.006918 - 0.399912 * cos($gamma) + 0.070257 * sin($gamma)
            - 0.006758 * cos(2 * $gamma) + 0.000907 * sin(2 * $gamma)
            - 0.002697 * cos(3 * $gamma) + 0.00148 * sin(3 * $gamma);

        $solarNoon = 12.0 + $tz - ($lng / 15.0) - ($eqTime / 60.0);

        $fajrOffset = $this->hourAngle($lat, $decl, -18.0);
        $sunriseOffset = $this->hourAngle($lat, $decl, -0.833);
        $sunsetOffset = $sunriseOffset;
        $ishaOffset = $this->hourAngle($lat, $decl, -18.0);

        // Hanafi Asr shadow factor = 2 (standard in Bangladesh)
        $asrAngle = rad2deg(atan(1.0 / (2.0 + tan(abs(deg2rad($lat) - $decl)))));
        $asrOffset = $this->hourAngle($lat, $decl, $asrAngle);

        $fajr = $solarNoon - $fajrOffset;
        $sunrise = $solarNoon - $sunriseOffset;
        $dhuhr = $solarNoon + (2.0 / 60.0);
        $asr = $solarNoon + $asrOffset;
        $maghrib = $solarNoon + $sunsetOffset + (2.0 / 60.0);
        $isha = $solarNoon + $ishaOffset;

        return [
            'fajr' => $this->formatHourBn($fajr),
            'sunrise' => $this->formatHourBn($sunrise),
            'dhuhr' => $this->formatHourBn($dhuhr),
            'asr' => $this->formatHourBn($asr),
            'maghrib' => $this->formatHourBn($maghrib),
            'isha' => $this->formatHourBn($isha),
            'sehri_end' => $this->formatHourBn($fajr - (3.0 / 60.0)),
            'iftar' => $this->formatHourBn($maghrib),
        ];
    }

    /**
     * Fetch live weather via OpenWeatherMap if API key configured, else return realistic seasonal estimates.
     *
     * @param  array{slug: string, name: string, name_bn: string, lat: float, lng: float}  $district
     * @return array{temp_c: int, feels_like: int, humidity: int, condition_bn: string, condition_en: string, source: string}
     */
    public function getWeather(array $district): array
    {
        $apiKey = trim((string) PlatformSetting::get('openweather_api_key', env('OPENWEATHER_API_KEY', '')));

        if ($apiKey !== '') {
            $cached = Cache::remember('weather_'.$district['slug'], 1800, function () use ($district, $apiKey) {
                try {
                    $resp = Http::timeout(5)->get('https://api.openweathermap.org/data/2.5/weather', [
                        'lat' => $district['lat'],
                        'lon' => $district['lng'],
                        'units' => 'metric',
                        'appid' => $apiKey,
                    ]);
                    if ($resp->successful()) {
                        $json = $resp->json();

                        return [
                            'temp_c' => (int) round((float) ($json['main']['temp'] ?? 26)),
                            'feels_like' => (int) round((float) ($json['main']['feels_like'] ?? 27)),
                            'humidity' => (int) ($json['main']['humidity'] ?? 65),
                            'condition_bn' => $this->translateWeatherCondition((string) ($json['weather'][0]['main'] ?? 'Clear')),
                            'condition_en' => (string) ($json['weather'][0]['main'] ?? 'Clear'),
                            'source' => 'openweather',
                        ];
                    }
                } catch (\Throwable) {
                }

                return null;
            });

            if (is_array($cached)) {
                return $cached;
            }
        }

        $month = Carbon::now('Asia/Dhaka')->month;
        $baseTemp = match (true) {
            in_array($month, [12, 1, 2], true) => 22,
            in_array($month, [3, 4, 5], true) => 33,
            in_array($month, [6, 7, 8, 9], true) => 30,
            default => 27,
        };
        $hashShift = (crc32($district['slug']) % 5) - 2;

        return [
            'temp_c' => $baseTemp + $hashShift,
            'feels_like' => $baseTemp + $hashShift + 1,
            'humidity' => in_array($month, [6, 7, 8, 9], true) ? 82 : 62,
            'condition_bn' => in_array($month, [6, 7, 8, 9], true) ? 'আংশিক মেঘলা ও বৃষ্টি' : 'রৌদ্রোজ্জ্বল আবহাওয়া',
            'condition_en' => in_array($month, [6, 7, 8, 9], true) ? 'Partly Cloudy' : 'Sunny',
            'source' => 'estimate',
        ];
    }

    /**
     * Get 8-division weather snapshot.
     *
     * @return array<int, array{name_bn: string, temp_c: int, condition_bn: string}>
     */
    public function getDivisionWeather(Carbon $date): array
    {
        $divisions = ['dhaka', 'chattogram', 'rajshahi', 'khulna', 'barishal', 'sylhet', 'rangpur', 'mymensingh'];
        $rows = [];
        foreach ($divisions as $slug) {
            $d = $this->findDistrict($slug);
            $w = $this->getWeather($d);
            $rows[] = [
                'name_bn' => $d['name_bn'],
                'temp_c' => $w['temp_c'],
                'condition_bn' => $w['condition_bn'],
            ];
        }

        return $rows;
    }

    /**
     * Fetch historical events on this date from Bangla Wikipedia with curated fallback.
     *
     * @return array{year: string, text: string}
     */
    public function getOnThisDay(Carbon $date): array
    {
        $key = 'onthisday_'.$date->format('m_d');

        return Cache::remember($key, 43200, function () use ($date) {
            try {
                $url = sprintf(
                    'https://bn.wikipedia.org/api/rest_v1/feed/onthisday/events/%02d/%02d',
                    $date->month,
                    $date->day
                );
                $resp = Http::withHeaders(['User-Agent' => 'FrameFusion/1.0'])->timeout(5)->get($url);
                if ($resp->successful()) {
                    $events = $resp->json('events');
                    if (is_array($events) && ! empty($events)) {
                        $first = $events[0];

                        return [
                            'year' => $this->toBanglaDigits((string) ($first['year'] ?? $date->year)),
                            'text' => (string) ($first['text'] ?? 'আজকের দিনে বিশ্ব ইতিহাসে গুরুত্বপূর্ণ ঘটনা সংঘটিত হয়েছিল।'),
                        ];
                    }
                }
            } catch (\Throwable) {
            }

            return [
                'year' => $this->toBanglaDigits('1971'),
                'text' => 'বাঙালি জাতির গৌরবময় ইতিহাস ও ঐতিহ্যের স্মরণীয় দিন। আপনার পেজের জন্য তথ্যটি এডিট করে ব্যবহার করতে পারবেন।',
            ];
        });
    }

    public function toBanglaDigits(string $input): string
    {
        return strtr($input, [
            '0' => '০', '1' => '১', '2' => '২', '3' => '৩', '4' => '৪',
            '5' => '৫', '6' => '৬', '7' => '৭', '8' => '৮', '9' => '৯',
        ]);
    }

    private function hourAngle(float $lat, float $decl, float $elevationDeg): float
    {
        $latRad = deg2rad($lat);
        $elevRad = deg2rad($elevationDeg);
        $cosH = (sin($elevRad) - sin($latRad) * sin($decl)) / (cos($latRad) * cos($decl));
        $cosH = max(-1.0, min(1.0, $cosH));

        return rad2deg(acos($cosH)) / 15.0;
    }

    private function formatHourBn(float $decimalHour): string
    {
        $normalized = fmod($decimalHour + 24.0, 24.0);
        $hours24 = (int) floor($normalized);
        $mins = (int) round(($normalized - $hours24) * 60);
        if ($mins >= 60) {
            $hours24 = ($hours24 + 1) % 24;
            $mins -= 60;
        }
        $hours12 = $hours24 % 12;
        if ($hours12 === 0) {
            $hours12 = 12;
        }
        $period = $hours24 < 12 ? 'ভোর/সকাল' : ($hours24 < 16 ? 'দুপুর' : ($hours24 < 18 ? 'বিকাল' : 'সন্ধ্যা/রাত'));
        if ($hours24 >= 18 && $hours24 < 20) {
            $period = 'সন্ধ্যা';
        } elseif ($hours24 >= 20) {
            $period = 'রাত';
        }

        return $this->toBanglaDigits(sprintf('%d:%02d', $hours12, $mins)).' ('.$period.')';
    }

    private function toHijri(Carbon $date): string
    {
        $jd = gregoriantojd($date->month, $date->day, $date->year);
        $l = $jd - 1948440 + 10632;
        $n = (int) floor(($l - 1) / 10631);
        $l = $l - 10631 * $n + 354;
        $j = ((int) floor((10985 - $l) / 5316)) * ((int) floor((50 * $l) / 17719))
            + ((int) floor($l / 5670)) * ((int) floor((43 * $l) / 15238));
        $l = $l - ((int) floor((30 - $j) / 15)) * ((int) floor((17719 * $j) / 50))
            - ((int) floor($j / 16)) * ((int) floor((15238 * $j) / 43)) + 29;
        $month = (int) floor((24 * $l) / 709);
        $day = $l - (int) floor((709 * $month) / 24);
        $year = 30 * $n + $j - 30;

        $hijriMonths = [
            1 => 'মহররম', 2 => 'সফর', 3 => 'রবিউল আউয়াল', 4 => 'রবিউস সানি',
            5 => 'জমাদিউল আউয়াল', 6 => 'জমাদিউস সানি', 7 => 'রজব', 8 => 'শাবান',
            9 => 'রমজান', 10 => 'শাওয়াল', 11 => 'জিলকদ', 12 => 'জিলহজ',
        ];

        return $this->toBanglaDigits((string) $day).' '.($hijriMonths[$month] ?? '').' '.$this->toBanglaDigits((string) $year).' হিজরি';
    }

    private function translateWeatherCondition(string $condition): string
    {
        return match (strtolower($condition)) {
            'clear' => 'রৌদ্রোজ্জ্বল',
            'clouds' => 'মেঘলা আকাশ',
            'rain', 'drizzle' => 'বৃষ্টিপাত',
            'thunderstorm' => 'বজ্রবৃষ্টি',
            'mist', 'fog', 'haze' => 'কুয়াশাচ্ছন্ন',
            default => $condition,
        };
    }
}
