package com.restaurant.features.delivery;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.restaurant.features.auth.JwtService;
import com.restaurant.features.auth.Role;
import com.restaurant.features.auth.User;
import com.restaurant.features.auth.UserRepository;
import com.restaurant.features.restaurant.RestaurantSetting;
import com.restaurant.features.restaurant.RestaurantSettingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:addresstestdb;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.h2.console.enabled=false"
})
class CustomerAddressIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CustomerAddressRepository addressRepository;

    @Autowired
    private RestaurantSettingRepository settingRepository;

    @Autowired
    private JwtService jwtService;

    private String token;

    @BeforeEach
    void setUp() {
        addressRepository.deleteAll();
        userRepository.deleteAll();

        RestaurantSetting setting = settingRepository.findFirstByOrderByIdAsc().orElseThrow();
        setting.setRestaurantLatitude(23.2437);
        setting.setRestaurantLongitude(77.4369);
        setting.setMaxDeliveryRadiusKm(2.5);
        settingRepository.save(setting);

        User user = new User();
        user.setFullName("Nikhil Sahu");
        user.setEmail("nikhil@test.local");
        user.setMobileNumber("9630377493");
        user.setPasswordHash("hashed");
        user.setRole(Role.ADMIN);
        user = userRepository.save(user);

        token = jwtService.generateToken(user);
    }

    @Test
    void createAndListAddressSucceeds() throws Exception {
        Map<String, Object> payload = Map.of(
                "label", "Home",
                "addressLine", "1033 new gourinagar",
                "landmark", "gouri nagar",
                "latitude", 23.2437,
                "longitude", 77.4369,
                "isDefault", true
        );

        mockMvc.perform(post("/api/addresses")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.label").value("Home"))
                .andExpect(jsonPath("$.isDefault").value(true));

        mockMvc.perform(get("/api/addresses")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].label").value("Home"));
    }
}
