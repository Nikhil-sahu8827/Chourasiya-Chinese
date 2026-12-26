package com.restaurant.features.restaurant;

import com.restaurant.common.exception.BadRequestException;
import com.restaurant.common.exception.ConflictException;
import com.restaurant.common.exception.ResourceNotFoundException;
import com.restaurant.features.restaurant.dto.RestaurantDtos.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class RestaurantService {

    private final RestaurantSettingRepository settingRepository;
    private final RestaurantScheduleRepository scheduleRepository;
    private final RestaurantHolidayRepository holidayRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private final String defaultName;
    private final String defaultAddress;
    private final String defaultWhatsapp;
    private final double defaultLat;
    private final double defaultLng;
    private final double defaultMaxRadiusKm;
    private volatile RestaurantStatusDto cachedStatus;
    private volatile long cachedStatusAtMs = 0L;

    public RestaurantService(
            RestaurantSettingRepository settingRepository,
            RestaurantScheduleRepository scheduleRepository,
            RestaurantHolidayRepository holidayRepository,
            SimpMessagingTemplate messagingTemplate,
            @Value("${app.restaurant.default-name:Chourasiya Chinese}") String defaultName,
            @Value("${app.restaurant.default-address:Main Market Road}") String defaultAddress,
            @Value("${app.restaurant.default-whatsapp:919876543210}") String defaultWhatsapp,
            @Value("${app.restaurant.default-lat:22.7676454}") double defaultLat,
            @Value("${app.restaurant.default-lng:75.8577363}") double defaultLng,
            @Value("${app.restaurant.max-delivery-radius-km:2.5}") double defaultMaxRadiusKm
    ) {
        this.settingRepository = settingRepository;
        this.scheduleRepository = scheduleRepository;
        this.holidayRepository = holidayRepository;
        this.messagingTemplate = messagingTemplate;
        this.defaultName = defaultName;
        this.defaultAddress = defaultAddress;
        this.defaultWhatsapp = defaultWhatsapp;
        this.defaultLat = defaultLat;
        this.defaultLng = defaultLng;
        this.defaultMaxRadiusKm = defaultMaxRadiusKm;
    }

    @Transactional
    public RestaurantSetting getOrCreateSetting() {
        return settingRepository.findFirstByOrderByIdAsc().orElseGet(() -> {
            RestaurantSetting setting = new RestaurantSetting();
            setting.setRestaurantName(defaultName);
            setting.setRestaurantAddress(defaultAddress);
            setting.setWhatsappNumber(defaultWhatsapp);
            setting.setRestaurantLatitude(defaultLat);
            setting.setRestaurantLongitude(defaultLng);
            setting.setMaxDeliveryRadiusKm(defaultMaxRadiusKm);
            setting.setTimezone("Asia/Kolkata");
            setting.setManualOverride(ManualOverride.AUTO);
            return settingRepository.save(setting);
        });
    }

    @Transactional
    public void ensureDefaultSchedules() {
        for (DayOfWeek day : DayOfWeek.values()) {
            if (scheduleRepository.findByDayOfWeek(day).isEmpty()) {
                RestaurantSchedule schedule = new RestaurantSchedule();
                schedule.setDayOfWeek(day);
                schedule.setOpeningTime(LocalTime.of(11, 0));
                schedule.setClosingTime(LocalTime.of(23, 30));
                schedule.setClosed(false);
                scheduleRepository.save(schedule);
            }
        }
    }

    @Transactional
    public RestaurantSettingDto getSettingsDto() {
        return RestaurantSettingDto.from(getOrCreateSetting());
    }

    @Transactional
    public RestaurantStatusDto getLiveStatus() {
        long nowMs = System.currentTimeMillis();
        RestaurantStatusDto cached = cachedStatus;
        if (cached != null && (nowMs - cachedStatusAtMs) < 5000L) {
            return cached;
        }
        RestaurantSetting setting = getOrCreateSetting();
        ZoneId zoneId = resolveZone(setting.getTimezone());
        ZonedDateTime now = ZonedDateTime.now(zoneId);
        Instant nowInstant = Instant.now();

        // Auto-expire temporary manual override if expired
        if (setting.getManualOverride() != ManualOverride.AUTO
                && setting.getOverrideExpiresAt() != null
                && !setting.getOverrideExpiresAt().isAfter(nowInstant)) {
            setting.setManualOverride(ManualOverride.AUTO);
            setting.setOverrideExpiresAt(null);
            setting = settingRepository.save(setting);
        }

        List<RestaurantSchedule> allSchedules = getSortedSchedulesInternal();
        Map<DayOfWeek, RestaurantSchedule> scheduleMap = allSchedules.stream()
                .collect(Collectors.toMap(RestaurantSchedule::getDayOfWeek, Function.identity()));

        LocalDate today = now.toLocalDate();
        LocalTime currentTime = now.toLocalTime();
        RestaurantSchedule todaySchedule = scheduleMap.get(today.getDayOfWeek());
        RestaurantSchedule yesterdaySchedule = scheduleMap.get(today.minusDays(1).getDayOfWeek());

        String openingTimeStr = todaySchedule != null && !todaySchedule.isClosed()
                ? todaySchedule.getOpeningTime().toString()
                : null;
        String closingTimeStr = todaySchedule != null && !todaySchedule.isClosed()
                ? todaySchedule.getClosingTime().toString()
                : null;

        boolean isOpen;
        String message;
        String nextOpeningTime = null;

        if (setting.getManualOverride() == ManualOverride.FORCE_OPEN) {
            isOpen = true;
            message = "Restaurant is currently OPEN (manual override active).";
        } else if (setting.getManualOverride() == ManualOverride.FORCE_CLOSED) {
            isOpen = false;
            message = "Restaurant is temporarily closed by management.";
        } else {
            Optional<RestaurantHoliday> todayHoliday = holidayRepository.findByHolidayDate(today);
            if (todayHoliday.isPresent()) {
                isOpen = false;
                message = "Closed today for holiday: " + todayHoliday.get().getDescription();
                nextOpeningTime = findNextOpening(today.plusDays(1), scheduleMap);
            } else if (isWithinYesterdayOvernightWindow(yesterdaySchedule, currentTime)) {
                isOpen = true;
                openingTimeStr = yesterdaySchedule.getOpeningTime().toString();
                closingTimeStr = yesterdaySchedule.getClosingTime().toString();
                message = "Open now until " + formatTime(yesterdaySchedule.getClosingTime()) + ".";
            } else if (todaySchedule == null || todaySchedule.isClosed()) {
                isOpen = false;
                message = "Restaurant is closed today.";
                nextOpeningTime = findNextOpening(today.plusDays(1), scheduleMap);
            } else if (isWithinTodaySchedule(todaySchedule, currentTime)) {
                isOpen = true;
                message = "Open now! Accepting Cash on Delivery orders until "
                        + formatTime(todaySchedule.getClosingTime()) + ".";
            } else {
                isOpen = false;
                if (currentTime.isBefore(todaySchedule.getOpeningTime())) {
                    message = "Currently closed. Opens today at " + formatTime(todaySchedule.getOpeningTime()) + ".";
                    nextOpeningTime = "Today at " + formatTime(todaySchedule.getOpeningTime());
                } else {
                    message = "Currently closed for today.";
                    nextOpeningTime = findNextOpening(today.plusDays(1), scheduleMap);
                }
            }
        }

        RestaurantStatusDto statusDto = new RestaurantStatusDto(
                isOpen,
                message,
                openingTimeStr,
                closingTimeStr,
                nextOpeningTime,
                setting.getMinimumOrderAmount(),
                setting.getWhatsappNumber(),
                setting.getRestaurantName(),
                setting.getRestaurantAddress(),
                setting.getRestaurantLatitude(),
                setting.getRestaurantLongitude(),
                setting.getMaxDeliveryRadiusKm(),
                setting.isHomeDeliveryEnabled(),
                setting.getTimezone(),
                setting.getManualOverride(),
                setting.getOverrideExpiresAt()
        );
        cachedStatus = statusDto;
        cachedStatusAtMs = System.currentTimeMillis();
        return statusDto;
    }

    @Transactional
    public RestaurantSettingDto updateSettings(UpdateRestaurantSettingRequest req) {
        cachedStatus = null;
        cachedStatusAtMs = 0L;
        RestaurantSetting setting = getOrCreateSetting();
        setting.setRestaurantName(req.restaurantName().trim());
        setting.setRestaurantAddress(req.restaurantAddress().trim());
        setting.setWhatsappNumber(req.whatsappNumber().trim());
        if (req.timezone() != null && !req.timezone().isBlank()) {
            resolveZone(req.timezone().trim());
            setting.setTimezone(req.timezone().trim());
        }
        setting.setMinimumOrderAmount(req.minimumOrderAmount());
        if (req.restaurantLatitude() != null) {
            if (!Double.isFinite(req.restaurantLatitude()) || req.restaurantLatitude() < -90.0 || req.restaurantLatitude() > 90.0) {
                throw new BadRequestException("Restaurant latitude must be between -90 and 90.");
            }
            setting.setRestaurantLatitude(req.restaurantLatitude());
        }
        if (req.restaurantLongitude() != null) {
            if (!Double.isFinite(req.restaurantLongitude()) || req.restaurantLongitude() < -180.0 || req.restaurantLongitude() > 180.0) {
                throw new BadRequestException("Restaurant longitude must be between -180 and 180.");
            }
            setting.setRestaurantLongitude(req.restaurantLongitude());
        }
        if (req.maxDeliveryRadiusKm() != null) {
            if (!Double.isFinite(req.maxDeliveryRadiusKm()) || req.maxDeliveryRadiusKm() <= 0) {
                throw new BadRequestException("Delivery radius must be greater than 0 KM.");
            }
            setting.setMaxDeliveryRadiusKm(req.maxDeliveryRadiusKm());
        }
        if (req.homeDeliveryEnabled() != null) {
            setting.setHomeDeliveryEnabled(req.homeDeliveryEnabled());
        }

        ManualOverride override = req.manualOverride() != null ? req.manualOverride() : ManualOverride.AUTO;
        setting.setManualOverride(override);
        if (override != ManualOverride.AUTO && req.overrideExpiryMinutes() != null && req.overrideExpiryMinutes() > 0) {
            setting.setOverrideExpiresAt(Instant.now().plus(req.overrideExpiryMinutes(), ChronoUnit.MINUTES));
        } else {
            setting.setOverrideExpiresAt(null);
        }

        RestaurantSetting saved = settingRepository.save(setting);
        broadcastStatusUpdate();
        return RestaurantSettingDto.from(saved);
    }

    @Transactional
    public List<RestaurantScheduleDto> getWeeklySchedule() {
        return getSortedSchedulesInternal().stream()
                .map(RestaurantScheduleDto::from)
                .toList();
    }

    @Transactional
    public List<RestaurantScheduleDto> updateWeeklySchedule(List<RestaurantScheduleDto> requests) {
        ensureDefaultSchedules();
        for (RestaurantScheduleDto dto : requests) {
            RestaurantSchedule schedule = scheduleRepository.findByDayOfWeek(dto.dayOfWeek())
                    .orElseGet(() -> {
                        RestaurantSchedule created = new RestaurantSchedule();
                        created.setDayOfWeek(dto.dayOfWeek());
                        return created;
                    });
            schedule.setOpeningTime(dto.openingTime());
            schedule.setClosingTime(dto.closingTime());
            schedule.setClosed(dto.closed());
            scheduleRepository.save(schedule);
        }
        broadcastStatusUpdate();
        return getWeeklySchedule();
    }

    @Transactional(readOnly = true)
    public List<RestaurantHolidayDto> getUpcomingHolidays() {
        LocalDate today = LocalDate.now(resolveZone(getOrCreateSettingReadOnlyTimezone()));
        return holidayRepository.findByHolidayDateGreaterThanEqualOrderByHolidayDateAsc(today).stream()
                .map(RestaurantHolidayDto::from)
                .toList();
    }

    @Transactional
    public RestaurantHolidayDto addHoliday(CreateHolidayRequest req) {
        if (holidayRepository.existsByHolidayDate(req.holidayDate())) {
            throw new ConflictException("A holiday is already scheduled for " + req.holidayDate() + ".");
        }
        RestaurantHoliday holiday = new RestaurantHoliday();
        holiday.setHolidayDate(req.holidayDate());
        holiday.setDescription(req.description().trim());
        RestaurantHoliday saved = holidayRepository.save(holiday);
        broadcastStatusUpdate();
        return RestaurantHolidayDto.from(saved);
    }

    @Transactional
    public void deleteHoliday(Long id) {
        if (!holidayRepository.existsById(id)) {
            throw new ResourceNotFoundException("Holiday not found.");
        }
        holidayRepository.deleteById(id);
        broadcastStatusUpdate();
    }

    public void broadcastStatusUpdate() {
        try {
            messagingTemplate.convertAndSend("/topic/restaurant/status", getLiveStatus());
        } catch (Exception ignored) {
            // Do not fail settings save if no WS subscribers are active
        }
    }

    private List<RestaurantSchedule> getSortedSchedulesInternal() {
        ensureDefaultSchedules();
        return scheduleRepository.findAll().stream()
                .sorted(Comparator.comparingInt(s -> s.getDayOfWeek().getValue()))
                .toList();
    }

    private boolean isWithinYesterdayOvernightWindow(RestaurantSchedule yesterday, LocalTime now) {
        if (yesterday == null || yesterday.isClosed()) {
            return false;
        }
        // Midnight-crossing schedule: closing time < opening time (e.g. 12:00 -> 01:00)
        return yesterday.getClosingTime().isBefore(yesterday.getOpeningTime())
                && now.isBefore(yesterday.getClosingTime());
    }

    private boolean isWithinTodaySchedule(RestaurantSchedule today, LocalTime now) {
        LocalTime open = today.getOpeningTime();
        LocalTime close = today.getClosingTime();
        if (close.isAfter(open)) {
            return !now.isBefore(open) && now.isBefore(close);
        }
        if (close.isBefore(open)) {
            // Overnight: active from opening time until midnight
            return !now.isBefore(open);
        }
        // Equal open & close treated as 24-hour open
        return true;
    }

    private String findNextOpening(LocalDate startDate, Map<DayOfWeek, RestaurantSchedule> scheduleMap) {
        for (int i = 0; i < 7; i++) {
            LocalDate candidate = startDate.plusDays(i);
            if (holidayRepository.existsByHolidayDate(candidate)) {
                continue;
            }
            RestaurantSchedule sched = scheduleMap.get(candidate.getDayOfWeek());
            if (sched != null && !sched.isClosed()) {
                String dayLabel = i == 0
                        ? "Tomorrow"
                        : candidate.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
                return dayLabel + " at " + formatTime(sched.getOpeningTime());
            }
        }
        return null;
    }

    private String getOrCreateSettingReadOnlyTimezone() {
        return settingRepository.findFirstByOrderByIdAsc()
                .map(RestaurantSetting::getTimezone)
                .orElse("Asia/Kolkata");
    }

    private ZoneId resolveZone(String timezone) {
        try {
            return ZoneId.of(timezone);
        } catch (Exception ex) {
            return ZoneId.of("Asia/Kolkata");
        }
    }

    private String formatTime(LocalTime time) {
        int hour = time.getHour();
        int minute = time.getMinute();
        String period = hour >= 12 ? "PM" : "AM";
        int displayHour = hour % 12 == 0 ? 12 : hour % 12;
        return String.format("%d:%02d %s", displayHour, minute, period);
    }
}
