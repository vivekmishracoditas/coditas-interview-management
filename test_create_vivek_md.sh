#!/bin/bash

# Comprehensive test suite for create_vivek_md.sh
# Following architecture plan with all edge cases covered

set -euo pipefail

# Test configuration
SCRIPT_PATH="./create_vivek_md.sh"
TARGET_FILE="vivek.md"
TEST_DIR="test_workspace"
LOG_FILE="test_results.log"

# Initialize test counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Test result logging
log_test() {
    local test_name="$1"
    local expected="$2"
    local actual="$3"
    local status="$4"
    
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    
    if [ "${status}" -eq 0 ]; then
        echo "✓ PASS: ${test_name}" | tee -a "${LOG_FILE}"
        PASSED_TESTS=$((PASSED_TESTS + 1))
    else
        echo "✗ FAIL: ${test_name}" | tee -a "${LOG_FILE}"
        echo "    Expected: ${expected}" | tee -a "${LOG_FILE}"
        echo "    Actual: ${actual}" | tee -a "${LOG_FILE}"
        FAILED_TESTS=$((FAILED_TESTS + 1))
    fi
}

# Setup test environment
setup_test() {
    # Clean up any previous test runs
    rm -rf "${TEST_DIR}"
    rm -f "${TARGET_FILE}"
    rm -f "${LOG_FILE}"
    rm -f "${TARGET_FILE}.tmp"
    
    # Create test directory
    mkdir -p "${TEST_DIR}"
    
    # Initialize log file
    echo "Test Suite Results - $(date)" > "${LOG_FILE}"
    echo "==================================" >> "${LOG_FILE}"
}

# Cleanup test environment
cleanup_test() {
    # Clean up test artifacts
    rm -rf "${TEST_DIR}"
    rm -f "${TARGET_FILE}"
    rm -f "${LOG_FILE}"
    rm -f "${TARGET_FILE}.tmp"
}

# Change to test directory
cd_test_dir() {
    cd "${TEST_DIR}"
}

# Back to original directory
cd_original_dir() {
    cd ..
}

# Test 1: Normal file creation
test_normal_creation() {
    echo "Running Test 1: Normal file creation"
    cd_test_dir
    
    # Run the script
    if bash "${SCRIPT_PATH}" 2>/dev/null; then
        local file_exists="-f ${TARGET_FILE}"
        local file_empty="-s ${TARGET_FILE}"
        
        if [ -f "${TARGET_FILE}" ] && [ ! -s "${TARGET_FILE}" ]; then
            log_test "Normal file creation" "File exists and is empty" "Success" 0
        else
            log_test "Normal file creation" "File exists and is empty" "File missing or not empty" 1
        fi
    else
        log_test "Normal file creation" "Script executes successfully" "Script failed" 1
    fi
    
    cd_original_dir
}

# Test 2: File existence and overwrite
test_file_overwrite() {
    echo "Running Test 2: File overwrite behavior"
    cd_test_dir
    
    # Create a file with content
    echo "existing content" > "${TARGET_FILE}"
    
    # Verify file exists and has content
    if [ -f "${TARGET_FILE}" ] && [ -s "${TARGET_FILE}" ]; then
        # Run the script
        if bash "${SCRIPT_PATH}" 2>/dev/null; then
            if [ -f "${TARGET_FILE}" ] && [ ! -s "${TARGET_FILE}" ]; then
                log_test "File overwrite" "File overwritten and empty" "Success" 0
            else
                log_test "File overwrite" "File overwritten and empty" "File still has content" 1
            fi
        else
            log_test "File overwrite" "Script executes successfully" "Script failed" 1
        fi
    else
        log_test "File overwrite setup" "File with content created" "Setup failed" 1
    fi
    
    cd_original_dir
}

# Test 3: Permission issues (simulate)
test_permission_denied() {
    echo "Running Test 3: Permission handling"
    
    # Test by trying to run from read-only directory (we'll simulate this)
    # This test checks if the script properly handles directory permissions
    cd_test_dir
    
    # Make directory read-only
    chmod a-w "${TEST_DIR}"
    
    # Try to run script
    if bash "${SCRIPT_PATH}" 2>&1 | grep -q "No write permissions"; then
        log_test "Permission denied" "Handles permission error gracefully" "Correct error message" 0
    else
        log_test "Permission denied" "Handles permission error gracefully" "No permission error or wrong message" 1
    fi
    
    # Restore permissions
    chmod u+w "${TEST_DIR}"
    cd_original_dir
}

# Test 4: Invalid filename format
test_invalid_filename() {
    echo "Running Test 4: Invalid filename handling"
    cd_test_dir
    
    # Create script with invalid filename (we'll modify the script temporarily)
    cp "${SCRIPT_PATH}" "${SCRIPT_PATH}.test"
    
    # Modify script to use invalid filename
    sed -i.bak 's/FILENAME="vivek.md"/FILENAME="invalid<>file.md"/' "${SCRIPT_PATH}.test"
    
    if bash "${SCRIPT_PATH}.test" 2>&1 | grep -q "Filename contains invalid characters"; then
        log_test "Invalid filename" "Rejects invalid filename" "Correct validation" 0
    else
        log_test "Invalid filename" "Rejects invalid filename" "No validation or wrong error" 1
    fi
    
    # Cleanup
    rm -f "${SCRIPT_PATH}.test" "${SCRIPT_PATH}.test.bak"
    cd_original_dir
}

# Test 5: Case sensitivity
test_case_sensitivity() {
    echo "Running Test 5: Case sensitivity handling"
    cd_test_dir
    
    # Create file with different case
    touch "VIVEK.md"
    
    # Run script
    if bash "${SCRIPT_PATH}" 2>/dev/null; then
        # Check if VIVEK.md was removed and vivek.md was created
        if [ ! -f "VIVEK.md" ] && [ -f "${TARGET_FILE}" ]; then
            log_test "Case sensitivity" "Handles case collision correctly" "Success" 0
        else
            log_test "Case sensitivity" "Handles case collision correctly" "Case collision not handled" 1
        fi
    else
        log_test "Case sensitivity" "Script executes with case conflict" "Script failed" 1
    fi
    
    cd_original_dir
}

# Test 6: Missing .md extension
test_missing_extension() {
    echo "Running Test 6: Missing extension handling"
    cd_test_dir
    
    # Create script without extension
    cp "${SCRIPT_PATH}" "${SCRIPT_PATH}.test"
    sed -i.bak 's/FILENAME="vivek.md"/FILENAME="vivek"/' "${SCRIPT_PATH}.test"
    
    if bash "${SCRIPT_PATH}.test" 2>&1 | grep -q "must have .md extension"; then
        log_test "Missing extension" "Requires .md extension" "Correct validation" 0
    else
        log_test "Missing extension" "Requires .md extension" "No extension validation" 1
    fi
    
    # Cleanup
    rm -f "${SCRIPT_PATH}.test" "${SCRIPT_PATH}.test.bak"
    cd_original_dir
}

# Test 7: Empty filename
test_empty_filename() {
    echo "Running Test 7: Empty filename handling"
    cd_test_dir
    
    # Create script with empty filename
    cp "${SCRIPT_PATH}" "${SCRIPT_PATH}.test"
    sed -i.bak 's/FILENAME="vivek.md"/FILENAME=""/' "${SCRIPT_PATH}.test"
    
    if bash "${SCRIPT_PATH}.test" 2>&1 | grep -q "Filename is empty"; then
        log_test "Empty filename" "Rejects empty filename" "Correct validation" 0
    else
        log_test "Empty filename" "Rejects empty filename" "No empty filename validation" 1
    fi
    
    # Cleanup
    rm -f "${SCRIPT_PATH}.test" "${SCRIPT_PATH}.test.bak"
    cd_original_dir
}

# Test 8: Atomic creation verification
test_atomic_creation() {
    echo "Running Test 8: Atomic creation verification"
    cd_test_dir
    
    # Run script
    bash "${SCRIPT_PATH}" 2>/dev/null
    
    # Check that no temporary file remains
    if [ ! -f "${TARGET_FILE}.tmp" ]; then
        log_test "Atomic creation" "No temporary file remains" "Atomic operation successful" 0
    else
        log_test "Atomic creation" "No temporary file remains" "Temporary file remains" 1
    fi
    
    cd_original_dir
}

# Test 9: Success verification
test_success_verification() {
    echo "Running Test 9: Success verification"
    cd_test_dir
    
    # Run script
    local output
    output=$(bash "${SCRIPT_PATH}" 2>&1) || output="FAILED"
    
    if [[ "${output}" == *"Successfully created empty file"* ]]; then
        log_test "Success verification" "Shows success message" "Correct output" 0
    else
        log_test "Success verification" "Shows success message" "Wrong or no success message: ${output}" 1
    fi
    
    cd_original_dir
}

# Run all tests
run_all_tests() {
    setup_test
    
    echo "Starting test suite..."
    echo "==================================" >> "${LOG_FILE}"
    
    test_normal_creation
    test_file_overwrite
    test_permission_denied
    test_invalid_filename
    test_case_sensitivity
    test_missing_extension
    test_empty_filename
    test_atomic_creation
    test_success_verification
    
    # Print summary
    echo "==================================" >> "${LOG_FILE}"
    echo "Test Summary:" >> "${LOG_FILE}"
    echo "Total tests: ${TOTAL_TESTS}" >> "${LOG_FILE}"
    echo "Passed: ${PASSED_TESTS}" >> "${LOG_FILE}"
    echo "Failed: ${FAILED_TESTS}" >> "${LOG_FILE}"
    echo "Success rate: $(( PASSED_TESTS * 100 / TOTAL_TESTS ))%" >> "${LOG_FILE}"
    
    echo ""
    echo "Test Suite Complete"
    echo "Total tests: ${TOTAL_TESTS}"
    echo "Passed: ${PASSED_TESTS}"
    echo "Failed: ${FAILED_TESTS}"
    echo "Success rate: $(( PASSED_TESTS * 100 / TOTAL_TESTS ))%"
    
    if [ "${FAILED_TESTS}" -gt 0 ]; then
        echo ""
        echo "Test log saved to: ${LOG_FILE}"
        exit 1
    else
        echo "All tests passed!"
        cleanup_test
        exit 0
    fi
}

# Check if test script exists
if [ ! -f "${SCRIPT_PATH}" ]; then
    echo "Error: Script ${SCRIPT_PATH} not found"
    exit 1
fi

# Run the test suite
run_all_tests